package texts

import (
	"context"
	"encoding/json/v2"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// fakeStore holds a single text and records the last one written and the
// last search. When err is set, every call fails with it.
type fakeStore struct {
	text    storage.SavedText
	written storage.SavedText
	search  string
	err     error
}

func (s *fakeStore) ListSavedTexts(_ context.Context, _ int, search string) ([]storage.SavedText, error) {
	s.search = search
	return []storage.SavedText{s.text}, s.err
}

func (s *fakeStore) SavedText(context.Context, int, int) (storage.SavedText, error) {
	return s.text, s.err
}

func (s *fakeStore) AddSavedText(_ context.Context, _ int, text storage.SavedText) (storage.SavedText, error) {
	s.written = text
	return text, s.err
}

func (s *fakeStore) UpdateSavedText(_ context.Context, _ int, text storage.SavedText) (storage.SavedText, error) {
	s.written = text
	return text, s.err
}

func (s *fakeStore) DeleteSavedText(context.Context, int, int) error {
	return s.err
}

// serve sends the request to the texts routes, as a logged in user.
func serve(h *Handlers, method, path, body string) *httptest.ResponseRecorder {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/texts", h.List)
	mux.HandleFunc("POST /api/texts", h.Add)
	mux.HandleFunc("GET /api/texts/{id}", h.Get)
	mux.HandleFunc("PUT /api/texts/{id}", h.Update)
	mux.HandleFunc("DELETE /api/texts/{id}", h.Delete)

	r := httptest.NewRequest(method, path, strings.NewReader(body))
	r = r.WithContext(httpapi.WithUser(r.Context(), storage.User{ID: 1, Name: "Ana", Role: storage.RolePlayer}))
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, r)
	return w
}

func assertError(t *testing.T, w *httptest.ResponseRecorder, status int, code httpapi.ErrorCode) {
	t.Helper()
	var body httpapi.Error
	if err := json.UnmarshalRead(w.Body, &body); err != nil {
		t.Fatalf("decoding body %s: %v", w.Body, err)
	}
	if w.Code != status || body.Code != code {
		t.Errorf("response = %d %s, want %d %s", w.Code, body.Code, status, code)
	}
}

func TestList(t *testing.T) {
	saved := time.Date(2026, 12, 2, 20, 30, 0, 0, time.UTC)
	store := &fakeStore{text: storage.SavedText{ID: 3, Language: "source", Content: "la mer", Note: "scène 1", CreatedAt: saved, UpdatedAt: saved}}

	w := serve(New(store), http.MethodGet, "/api/texts?search=+mer+", "")

	want := `{"texts":[{"id":3,"lang":"source","content":"la mer","note":"scène 1",` +
		`"created_at":"2026-12-02T20:30:00Z","updated_at":"2026-12-02T20:30:00Z"}]}`
	if w.Code != http.StatusOK || w.Body.String() != want {
		t.Errorf("response = %d %s, want 200 %s", w.Code, w.Body, want)
	}
	if store.search != "mer" {
		t.Errorf("searched %q, want mer", store.search)
	}
}

func TestAdd(t *testing.T) {
	tests := []struct {
		name string
		body string
	}{
		{"an unknown language", `{"lang": "fr", "content": "la mer"}`},
		{"an empty text", `{"lang": "source", "content": "  \n "}`},
	}
	for _, tt := range tests {
		t.Run("refuses "+tt.name, func(t *testing.T) {
			assertError(t, serve(New(&fakeStore{}), http.MethodPost, "/api/texts", tt.body), http.StatusBadRequest, httpapi.CodeInvalidRequest)
		})
	}

	t.Run("refuses a too long text or note", func(t *testing.T) {
		tooLong := strings.Repeat("a", storage.MaxTextLength+1)
		h := New(&fakeStore{})

		assertError(t, serve(h, http.MethodPost, "/api/texts", `{"lang": "source", "content": "`+tooLong+`"}`), http.StatusBadRequest, httpapi.CodeTextTooLong)
		assertError(t, serve(h, http.MethodPost, "/api/texts", `{"lang": "source", "content": "la mer", "note": "`+tooLong+`"}`), http.StatusBadRequest, httpapi.CodeTextTooLong)
	})
}

func TestUpdate(t *testing.T) {
	t.Run("replaces the whole text", func(t *testing.T) {
		store := &fakeStore{}

		w := serve(New(store), http.MethodPut, "/api/texts/3", `{"lang": "con", "content": "ailo", "note": " "}`)

		want := storage.SavedText{ID: 3, Language: "con", Content: "ailo"}
		if w.Code != http.StatusOK || store.written != want {
			t.Errorf("response = %d, written = %+v, want 200 %+v", w.Code, store.written, want)
		}
	})

	t.Run("doesn't find a text of another user", func(t *testing.T) {
		h := New(&fakeStore{err: storage.ErrNotFound})
		assertError(t, serve(h, http.MethodPut, "/api/texts/3", `{"lang": "con", "content": "ailo"}`), http.StatusNotFound, httpapi.CodeNotFound)
	})
}
