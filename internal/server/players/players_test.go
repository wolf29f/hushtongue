package players

import (
	"context"
	"encoding/json/v2"
	"errors"
	"net/http"
	"net/http/httptest"
	"net/url"
	"reflect"
	"slices"
	"strings"
	"testing"

	"github.com/wolf29f/hushtongue/internal/server/auth"
	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// fakeStore keeps the players in memory, answers with roots and records the
// forms it was asked for. When err is set, every call fails with it.
type fakeStore struct {
	players    []storage.User
	loginLinks map[int][]byte // by player id
	roots      []storage.PlayerRoots
	forms      []string
	err        error
}

func newFakeStore() *fakeStore {
	return &fakeStore{loginLinks: make(map[int][]byte)}
}

func (s *fakeStore) ListPlayers(context.Context) ([]storage.User, error) {
	return s.players, s.err
}

func (s *fakeStore) CreatePlayer(_ context.Context, name string, loginLinkHash []byte) (storage.User, error) {
	if s.err != nil {
		return storage.User{}, s.err
	}
	for _, player := range s.players {
		if player.Name == name {
			return storage.User{}, storage.ErrNameTaken
		}
	}
	player := storage.User{ID: len(s.players) + 2, Name: name, Role: storage.RolePlayer}
	s.players = append(s.players, player)
	s.loginLinks[player.ID] = loginLinkHash
	return player, nil
}

func (s *fakeStore) SetPlayerLoginLink(_ context.Context, id int, loginLinkHash []byte) error {
	if s.err != nil {
		return s.err
	}
	if _, ok := s.loginLinks[id]; !ok {
		return storage.ErrNotFound
	}
	s.loginLinks[id] = loginLinkHash
	return nil
}

func (s *fakeStore) DeletePlayer(_ context.Context, id int) error {
	if s.err != nil {
		return s.err
	}
	if _, ok := s.loginLinks[id]; !ok {
		return storage.ErrNotFound
	}
	delete(s.loginLinks, id)
	s.players = slices.DeleteFunc(s.players, func(player storage.User) bool { return player.ID == id })
	return nil
}

func (s *fakeStore) LookupPlayersRoots(_ context.Context, normalized []string) ([]storage.PlayerRoots, error) {
	s.forms = normalized
	return s.roots, s.err
}

// serve sends the request to the players routes.
func serve(h *Handlers, method, path, body string) *httptest.ResponseRecorder {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/players", h.List)
	mux.HandleFunc("POST /api/players", h.Create)
	mux.HandleFunc("POST /api/players/{id}/login-link", h.RegenerateLoginLink)
	mux.HandleFunc("DELETE /api/players/{id}", h.Delete)
	mux.HandleFunc("QUERY /api/players/vocabulary", h.ReadVocabulary)

	w := httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest(method, path, strings.NewReader(body)))
	return w
}

func decode(t *testing.T, w *httptest.ResponseRecorder, v any) {
	t.Helper()
	if err := json.UnmarshalRead(w.Body, v); err != nil {
		t.Fatalf("decoding body %s: %v", w.Body, err)
	}
}

func assertError(t *testing.T, w *httptest.ResponseRecorder, status int, code httpapi.ErrorCode) {
	t.Helper()
	var body httpapi.Error
	decode(t, w, &body)
	if w.Code != status || body.Code != code {
		t.Errorf("response = %d %s, want %d %s", w.Code, body.Code, status, code)
	}
}

// loginLinkToken returns the token of the login link.
func loginLinkToken(t *testing.T, loginLink string) string {
	t.Helper()
	parsed, err := url.Parse(loginLink)
	if err != nil {
		t.Fatalf("parsing login link %q: %v", loginLink, err)
	}
	token, found := strings.CutPrefix(parsed.Path, "/login/")
	if !found || token == "" {
		t.Fatalf("login link %q, want /login/{token}", loginLink)
	}
	return token
}

func TestCreate(t *testing.T) {
	t.Run("creates a player with a login link", func(t *testing.T) {
		store := newFakeStore()
		h := New(nil, store)

		w := serve(h, http.MethodPost, "/api/players", `{"name": "  Ana  "}`)

		var body createResponse
		decode(t, w, &body)
		if w.Code != http.StatusCreated || body.Name != "Ana" || body.ID != 2 {
			t.Errorf("create = %d %+v, want 201 Ana", w.Code, body)
		}
		if !strings.HasPrefix(body.LoginLink, "http://example.com/login/") || len(loginLinkToken(t, body.LoginLink)) < 43 {
			t.Errorf("link = %q, want http://example.com/login/{32-byte token}", body.LoginLink)
		}
		if !slices.Equal(store.loginLinks[2], auth.HashToken(loginLinkToken(t, body.LoginLink))) {
			t.Error("stored link hash isn't the hash of the link's token")
		}
	})

	t.Run("refuses an empty name", func(t *testing.T) {
		h := New(nil, newFakeStore())

		assertError(t, serve(h, http.MethodPost, "/api/players", `{"name": "  "}`), http.StatusBadRequest, httpapi.CodePlayerNameRequired)
	})

	t.Run("refuses a too long name", func(t *testing.T) {
		h := New(nil, newFakeStore())

		assertError(t, serve(h, http.MethodPost, "/api/players", `{"name": "`+strings.Repeat("a", storage.MaxNameLength+1)+`"}`), http.StatusBadRequest, httpapi.CodePlayerNameTooLong)
	})

	t.Run("refuses a taken name", func(t *testing.T) {
		h := New(nil, newFakeStore())
		serve(h, http.MethodPost, "/api/players", `{"name": "Ana"}`)

		assertError(t, serve(h, http.MethodPost, "/api/players", `{"name": "Ana"}`), http.StatusConflict, httpapi.CodeNameTaken)
	})
}

func TestLoginLink(t *testing.T) {
	tests := []struct {
		name      string
		publicURL *url.URL
		headers   map[string]string
		want      string
	}{
		{"public URL", &url.URL{Scheme: "https", Host: "jdr.example", Path: "/hushtongue/"}, nil,
			"https://jdr.example/hushtongue/login/"},
		{"request address", nil, nil, "http://example.com/login/"},
		{"reverse proxy", nil, map[string]string{"X-Forwarded-Proto": "https"}, "https://example.com/login/"},
		{"invalid forwarded scheme", nil, map[string]string{"X-Forwarded-Proto": "javascript"}, "http://example.com/login/"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			h := New(tt.publicURL, newFakeStore())
			r := httptest.NewRequest(http.MethodPost, "http://example.com/api/players", nil)
			for name, value := range tt.headers {
				r.Header.Set(name, value)
			}

			if got := h.loginLink(r, "token"); got != tt.want+"token" {
				t.Errorf("loginLink() = %q, want %q", got, tt.want+"token")
			}
		})
	}
}

func TestList(t *testing.T) {
	store := newFakeStore()
	h := New(nil, store)

	w := serve(h, http.MethodGet, "/api/players", "")
	if got := w.Body.String(); w.Code != http.StatusOK || got != "[]" {
		t.Errorf("list = %d %s, want 200 []", w.Code, got)
	}

	serve(h, http.MethodPost, "/api/players", `{"name": "Zoé"}`)
	serve(h, http.MethodPost, "/api/players", `{"name": "Ana"}`)
	w = serve(h, http.MethodGet, "/api/players", "")

	var body []playerResponse
	decode(t, w, &body)
	want := []playerResponse{{ID: 2, Name: "Zoé"}, {ID: 3, Name: "Ana"}}
	if w.Code != http.StatusOK || !slices.Equal(body, want) {
		t.Errorf("list = %d %+v, want 200 %+v", w.Code, body, want)
	}
}

func TestRegenerateLoginLink(t *testing.T) {
	t.Run("replaces the link", func(t *testing.T) {
		store := newFakeStore()
		h := New(nil, store)
		var created createResponse
		decode(t, serve(h, http.MethodPost, "/api/players", `{"name": "Ana"}`), &created)

		w := serve(h, http.MethodPost, "/api/players/2/login-link", "{}")

		var body loginLinkResponse
		decode(t, w, &body)
		if w.Code != http.StatusOK || body.LoginLink == created.LoginLink {
			t.Fatalf("regenerate = %d %+v, want 200 with a new link", w.Code, body)
		}
		if !slices.Equal(store.loginLinks[2], auth.HashToken(loginLinkToken(t, body.LoginLink))) {
			t.Error("stored link hash isn't the hash of the new link's token")
		}
	})

	for _, path := range []string{"/api/players/999/login-link", "/api/players/abc/login-link"} {
		t.Run("refuses "+path, func(t *testing.T) {
			h := New(nil, newFakeStore())

			assertError(t, serve(h, http.MethodPost, path, "{}"), http.StatusNotFound, httpapi.CodeNotFound)
		})
	}
}

func TestDelete(t *testing.T) {
	t.Run("deletes the player", func(t *testing.T) {
		store := newFakeStore()
		h := New(nil, store)
		serve(h, http.MethodPost, "/api/players", `{"name": "Ana"}`)

		if w := serve(h, http.MethodDelete, "/api/players/2", ""); w.Code != http.StatusNoContent {
			t.Fatalf("delete = %d %s, want 204", w.Code, w.Body)
		}
		if len(store.players) != 0 {
			t.Errorf("players = %+v, want none", store.players)
		}
	})

	t.Run("refuses an unknown player", func(t *testing.T) {
		h := New(nil, newFakeStore())

		assertError(t, serve(h, http.MethodDelete, "/api/players/999", ""), http.StatusNotFound, httpapi.CodeNotFound)
	})
}

func TestStoreFailure(t *testing.T) {
	store := newFakeStore()
	store.err = errors.New("database down")
	h := New(nil, store)

	assertError(t, serve(h, http.MethodGet, "/api/players", ""), http.StatusInternalServerError, httpapi.CodeInternal)
}

func TestReadVocabulary(t *testing.T) {
	store := &fakeStore{roots: []storage.PlayerRoots{
		{Player: storage.User{ID: 2, Name: "Ana"}, Translations: map[string][]string{"ailo": {"mer", "océan"}, "vora": {}}},
		{Player: storage.User{ID: 3, Name: "Bob"}, Translations: map[string][]string{}},
	}}

	w := serve(New(nil, store), "QUERY", "/api/players/vocabulary", `{"words": ["Ailo", "vora", " ", "ÁILO", "kesh"]}`)

	var got vocabularyResponse
	decode(t, w, &got)
	want := vocabularyResponse{Players: []playerVocabulary{
		{ID: 2, Name: "Ana", Translated: []string{"Ailo"}, Untranslated: []string{"vora"}, Unknown: []string{"kesh"},
			Translations: map[string][]string{"Ailo": {"mer", "océan"}, "vora": {}, "ÁILO": {"mer", "océan"}}},
		{ID: 3, Name: "Bob", Translated: []string{}, Untranslated: []string{}, Unknown: []string{"Ailo", "vora", "kesh"},
			Translations: map[string][]string{}},
	}}
	if w.Code != http.StatusOK || !reflect.DeepEqual(got, want) {
		t.Errorf("vocabulary = %d %+v, want 200 %+v", w.Code, got, want)
	}
	if want := []string{"ailo", "vora", "kesh"}; !slices.Equal(store.forms, want) {
		t.Errorf("looked up forms %v, want %v", store.forms, want)
	}
}
