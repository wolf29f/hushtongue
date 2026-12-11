package server

import (
	"encoding/json/v2"
	"net/http"
	"net/http/httptest"
	"os"
	"strconv"
	"strings"
	"testing"
	"testing/fstest"

	"github.com/wolf29f/hushtongue/internal/config"
	"github.com/wolf29f/hushtongue/internal/pgtest"
	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage/postgres"
)

func TestMain(m *testing.M) {
	os.Exit(pgtest.Run(m))
}

func TestRoutes(t *testing.T) {
	tests := []struct {
		name       string
		method     string
		path       string
		wantStatus int
		wantBody   string
	}{
		{"live", http.MethodGet, "/api/health/live", http.StatusOK, `{"status":"ok"}`},
		{"settings", http.MethodGet, "/api/settings", http.StatusOK, `{"languages":{"source":"Français","con":"Ailo"},"default_theme":"white"}`},
		{"unknown route", http.MethodGet, "/api/nope", http.StatusNotFound,
			`{"error":"not_found","message":"Ressource introuvable."}`},
		{"wrong method", http.MethodPost, "/api/health/live", http.StatusMethodNotAllowed,
			`{"error":"method_not_allowed","message":"Méthode non autorisée."}`},
		{"mutation without JSON", http.MethodPost, "/api/logout", http.StatusUnsupportedMediaType,
			`{"error":"unsupported_media_type","message":"Le corps de la requête doit être en JSON."}`},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			New(testConfig, postgres.New(nil), testFront).routes().ServeHTTP(w, httptest.NewRequest(tt.method, tt.path, nil))

			if w.Code != tt.wantStatus {
				t.Errorf("status = %d, want %d", w.Code, tt.wantStatus)
			}
			if got := w.Header().Get("Content-Type"); got != "application/json" {
				t.Errorf("Content-Type = %q, want application/json", got)
			}
			if got := w.Body.String(); got != tt.wantBody {
				t.Errorf("body = %s, want %s", got, tt.wantBody)
			}
		})
	}
}

func TestCrossOrigin(t *testing.T) {
	tests := []struct {
		name    string
		method  string
		path    string
		headers map[string]string
		denied  bool
	}{
		{"cross-site mutation", http.MethodPost, "/api/login", map[string]string{"Sec-Fetch-Site": "cross-site"}, true},
		{"same-site mutation", http.MethodPost, "/api/login", map[string]string{"Sec-Fetch-Site": "same-site"}, true},
		{"same-origin mutation", http.MethodPost, "/api/login", map[string]string{"Sec-Fetch-Site": "same-origin"}, false},
		{"other Origin without Sec-Fetch-Site", http.MethodPost, "/api/login",
			map[string]string{"Origin": "https://evil.example"}, true},
		{"same Origin without Sec-Fetch-Site", http.MethodPost, "/api/login",
			map[string]string{"Origin": "http://example.com"}, false},
		{"non-browser mutation", http.MethodPost, "/api/login", nil, false},
		{"cross-site read", http.MethodGet, "/api/health/live", map[string]string{"Sec-Fetch-Site": "cross-site"}, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			// Empty credentials are refused before reaching the database
			r := httptest.NewRequest(tt.method, tt.path, strings.NewReader("{}"))
			r.Header.Set("Content-Type", "application/json")
			for name, value := range tt.headers {
				r.Header.Set(name, value)
			}
			w := httptest.NewRecorder()
			New(testConfig, postgres.New(nil), testFront).routes().ServeHTTP(w, r)

			if tt.denied {
				assertError(t, w, http.StatusForbidden, httpapi.CodeCrossOrigin)
			} else if w.Code == http.StatusForbidden {
				t.Errorf("status = 403, want the request through")
			}
		})
	}
}

func TestFrontRoutes(t *testing.T) {
	tests := []struct {
		name       string
		method     string
		path       string
		wantStatus int
		wantBody   string
	}{
		{"page of the front", http.MethodGet, "/login/abc", http.StatusOK, "index"},
		{"asset", http.MethodGet, "/assets/app-1a.js", http.StatusOK, "app"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			w := httptest.NewRecorder()
			New(testConfig, postgres.New(nil), testFront).routes().ServeHTTP(w, httptest.NewRequest(tt.method, tt.path, nil))

			if w.Code != tt.wantStatus {
				t.Errorf("status = %d, want %d", w.Code, tt.wantStatus)
			}
			if got := w.Body.String(); got != tt.wantBody {
				t.Errorf("body = %q, want %q", got, tt.wantBody)
			}
		})
	}
}

var testFront = fstest.MapFS{
	"index.html":       {Data: []byte("index")},
	"assets/app-1a.js": {Data: []byte("app")},
}

var testConfig = config.Config{
	GMUsername:      "mj",
	GMPassword:      "secret",
	SourceLangLabel: "Français",
	ConLangLabel:    "Ailo",
	DefaultTheme:    "white",
}

// newTestServer returns a server on a fresh database holding the GM.
func newTestServer(t *testing.T) *Server {
	t.Helper()
	store := postgres.New(pgtest.New(t))
	if err := store.SetGM(t.Context(), testConfig.GMUsername); err != nil {
		t.Fatalf("SetGM() failed: %v", err)
	}
	return New(testConfig, store, testFront)
}

// serve sends the request to the server's routes, with a JSON Content-Type
// when it has a body.
func serve(s *Server, method, path, body string, cookies ...*http.Cookie) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, path, strings.NewReader(body))
	if body != "" {
		r.Header.Set("Content-Type", "application/json")
	}
	for _, cookie := range cookies {
		r.AddCookie(cookie)
	}
	w := httptest.NewRecorder()
	s.routes().ServeHTTP(w, r)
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

// These tests go through the routes on Postgres: the wiring of the handlers,
// which the features' tests on fakes can't check.

const sessionCookie = "hushtongue_session"

// sessionCookieOf returns the session cookie set by the response, or nil.
func sessionCookieOf(w *httptest.ResponseRecorder) *http.Cookie {
	for _, cookie := range w.Result().Cookies() {
		if cookie.Name == sessionCookie {
			return cookie
		}
	}
	return nil
}

// login logs the GM in and returns the session cookie.
func login(t *testing.T, s *Server) *http.Cookie {
	t.Helper()
	w := serve(s, http.MethodPost, "/api/login", `{"name": "mj", "password": "secret"}`)
	cookie := sessionCookieOf(w)
	if w.Code != http.StatusOK || cookie == nil {
		t.Fatalf("login = %d %s, want 200 with a cookie", w.Code, w.Body)
	}
	return cookie
}

type player struct {
	ID        int    `json:"id"`
	LoginLink string `json:"login_link"`
}

// createPlayer creates the player as the GM.
func createPlayer(t *testing.T, s *Server, gm *http.Cookie, name string) player {
	t.Helper()
	w := serve(s, http.MethodPost, "/api/players", `{"name": "`+name+`"}`, gm)
	var created player
	decode(t, w, &created)
	if w.Code != http.StatusCreated {
		t.Fatalf("creating player = %d %s, want 201", w.Code, w.Body)
	}
	return created
}

// linkLogin logs in with the login link.
func loginWithLink(s *Server, loginLink string) *httptest.ResponseRecorder {
	token := loginLink[strings.LastIndex(loginLink, "/")+1:]
	return serve(s, http.MethodPost, "/api/login/link", `{"token": "`+token+`"}`)
}

func TestReady(t *testing.T) {
	if w := serve(newTestServer(t), http.MethodGet, "/api/health/ready", ""); w.Code != http.StatusOK {
		t.Errorf("ready = %d %s, want 200", w.Code, w.Body)
	}
}

func TestPlayersRequireGM(t *testing.T) {
	s := newTestServer(t)
	created := createPlayer(t, s, login(t, s), "Ana")
	playerCookie := sessionCookieOf(loginWithLink(s, created.LoginLink))
	path := "/api/players/" + strconv.Itoa(created.ID)

	routes := []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/api/players"},
		{http.MethodPost, "/api/players"},
		{http.MethodPost, path + "/login-link"},
		{http.MethodDelete, path},
		{"QUERY", "/api/players/vocabulary"},
	}
	for _, route := range routes {
		t.Run(route.method+" "+route.path, func(t *testing.T) {
			assertError(t, serve(s, route.method, route.path, `{"name": "Bob"}`, playerCookie), http.StatusForbidden, httpapi.CodeForbidden)
			assertError(t, serve(s, route.method, route.path, `{"name": "Bob"}`), http.StatusUnauthorized, httpapi.CodeUnauthenticated)
		})
	}
}

// TestPlayerLifecycle follows a player from creation to deletion, through
// their sessions and links.
func TestPlayerLifecycle(t *testing.T) {
	s := newTestServer(t)
	gm := login(t, s)

	if w := serve(s, http.MethodGet, "/api/me", "", gm); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"role":"gm"`) {
		t.Fatalf("GM me = %d %s, want 200 gm", w.Code, w.Body)
	}

	created := createPlayer(t, s, gm, "Ana")
	assertError(t, serve(s, http.MethodPost, "/api/players", `{"name": "mj"}`, gm), http.StatusConflict, httpapi.CodeAlreadyExists)

	oldSession := sessionCookieOf(loginWithLink(s, created.LoginLink))
	if w := serve(s, http.MethodGet, "/api/me", "", oldSession); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"name":"Ana"`) {
		t.Fatalf("player me = %d %s, want 200 Ana", w.Code, w.Body)
	}

	w := serve(s, http.MethodPost, "/api/players/"+strconv.Itoa(created.ID)+"/login-link", "{}", gm)
	var regenerated player
	decode(t, w, &regenerated)
	if w.Code != http.StatusOK {
		t.Fatalf("regenerate = %d, want 200", w.Code)
	}
	assertError(t, serve(s, http.MethodGet, "/api/me", "", oldSession), http.StatusUnauthorized, httpapi.CodeUnauthenticated)
	assertError(t, loginWithLink(s, created.LoginLink), http.StatusUnauthorized, httpapi.CodeInvalidLoginLink)
	newSession := sessionCookieOf(loginWithLink(s, regenerated.LoginLink))
	if newSession == nil {
		t.Fatal("login with the new link refused")
	}

	if w := serve(s, http.MethodDelete, "/api/players/"+strconv.Itoa(created.ID), "{}", gm); w.Code != http.StatusNoContent {
		t.Fatalf("delete = %d, want 204", w.Code)
	}
	assertError(t, serve(s, http.MethodGet, "/api/me", "", newSession), http.StatusUnauthorized, httpapi.CodeUnauthenticated)

	if w := serve(s, http.MethodPost, "/api/logout", "{}", gm); w.Code != http.StatusNoContent {
		t.Fatalf("logout = %d, want 204", w.Code)
	}
	assertError(t, serve(s, http.MethodGet, "/api/me", "", gm), http.StatusUnauthorized, httpapi.CodeUnauthenticated)
}

type word struct {
	ID           int    `json:"id"`
	Kind         string `json:"kind"`
	Translations []struct {
		ID     int    `json:"id"`
		Origin string `json:"origin"`
		Note   string `json:"note"`
		Word   struct {
			ID   int    `json:"id"`
			Text string `json:"text"`
		} `json:"word"`
	} `json:"translations"`
}

// addWord adds the root to the dictionary of the cookie's user.
func addWord(t *testing.T, s *Server, cookie *http.Cookie, lang, text string) word {
	t.Helper()
	w := serve(s, http.MethodPost, "/api/words", `{"lang": "`+lang+`", "text": "`+text+`"}`, cookie)
	var added word
	decode(t, w, &added)
	if w.Code != http.StatusCreated {
		t.Fatalf("adding word = %d %s, want 201", w.Code, w.Body)
	}
	return added
}

// sheet returns the sheet of the word.
func sheet(t *testing.T, s *Server, cookie *http.Cookie, id int) word {
	t.Helper()
	w := serve(s, http.MethodGet, "/api/words/"+strconv.Itoa(id), "", cookie)
	var got word
	decode(t, w, &got)
	if w.Code != http.StatusOK {
		t.Fatalf("sheet = %d %s, want 200", w.Code, w.Body)
	}
	return got
}

func TestRoutesRequireSession(t *testing.T) {
	s := newTestServer(t)
	gm := login(t, s)
	mer := addWord(t, s, gm, "source", "mer")
	playerCookie := sessionCookieOf(loginWithLink(s, createPlayer(t, s, gm, "Ana").LoginLink))
	path := "/api/words/" + strconv.Itoa(mer.ID)

	routes := []struct {
		method string
		path   string
	}{
		{http.MethodGet, "/api/words?lang=source"},
		{http.MethodPost, "/api/words"},
		{http.MethodGet, path},
		{http.MethodPut, path + "/text"},
		{http.MethodDelete, path},
		{http.MethodPost, path + "/merge"},
		{http.MethodPut, path + "/kind"},
		{http.MethodPost, path + "/translations"},
		{http.MethodPut, "/api/translations/1/note"},
		{http.MethodDelete, "/api/translations/1"},
		{http.MethodGet, path + "/translation-proposals"},
		{http.MethodPost, path + "/translation-proposals/apply"},
		{"QUERY", "/api/tokens"},
		{http.MethodGet, "/api/suggestions?lang=source"},
		{http.MethodPost, "/api/import"},
		{http.MethodGet, "/api/texts"},
		{http.MethodPost, "/api/texts"},
		{http.MethodGet, "/api/texts/1"},
		{http.MethodPut, "/api/texts/1"},
		{http.MethodDelete, "/api/texts/1"},
	}
	for _, route := range routes {
		t.Run(route.method+" "+route.path, func(t *testing.T) {
			assertError(t, serve(s, route.method, route.path, `{}`), http.StatusUnauthorized, httpapi.CodeUnauthenticated)
		})
	}

	t.Run("the kind and the generation are the GM's", func(t *testing.T) {
		ailo := addWord(t, s, playerCookie, "con", "ailo")
		assertError(t, serve(s, http.MethodPut, "/api/words/"+strconv.Itoa(ailo.ID)+"/kind", `{"kind": "prefix"}`, playerCookie), http.StatusForbidden, httpapi.CodeForbidden)
		mer := addWord(t, s, playerCookie, "source", "mer")
		assertError(t, serve(s, http.MethodGet, "/api/words/"+strconv.Itoa(mer.ID)+"/translation-proposals", "", playerCookie), http.StatusForbidden, httpapi.CodeForbidden)
		assertError(t, serve(s, http.MethodPost, "/api/words/"+strconv.Itoa(mer.ID)+"/translation-proposals/apply", `{"parts": []}`, playerCookie), http.StatusForbidden, httpapi.CodeForbidden)
	})
}

// TestDictionaryIsolation checks that a player can't reach the GM's words
// and translations by their ids.
func TestDictionaryIsolation(t *testing.T) {
	s := newTestServer(t)
	gm := login(t, s)
	mer := addWord(t, s, gm, "source", "mer")
	if w := serve(s, http.MethodPost, "/api/words/"+strconv.Itoa(mer.ID)+"/translations", `{"text": "ailo"}`, gm); w.Code != http.StatusNoContent {
		t.Fatalf("adding translation = %d %s, want 204", w.Code, w.Body)
	}
	translation := sheet(t, s, gm, mer.ID).Translations[0]
	playerCookie := sessionCookieOf(loginWithLink(s, createPlayer(t, s, gm, "Ana").LoginLink))
	own := addWord(t, s, playerCookie, "source", "ciel")
	path := "/api/words/" + strconv.Itoa(mer.ID)

	requests := []struct {
		method string
		path   string
		body   string
	}{
		{http.MethodGet, path, ""},
		{http.MethodPut, path + "/text", `{"text": "mère"}`},
		{http.MethodDelete, path, "{}"},
		{http.MethodPost, path + "/merge", `{"into": ` + strconv.Itoa(own.ID) + `}`},
		{http.MethodPost, "/api/words/" + strconv.Itoa(own.ID) + "/merge", `{"into": ` + strconv.Itoa(mer.ID) + `}`},
		{http.MethodPost, path + "/translations", `{"text": "vora"}`},
		{http.MethodPost, "/api/words/" + strconv.Itoa(own.ID) + "/translations", `{"word_id": ` + strconv.Itoa(translation.Word.ID) + `}`},
		{http.MethodPut, "/api/translations/" + strconv.Itoa(translation.ID) + "/note", `{"note": "vu"}`},
		{http.MethodDelete, "/api/translations/" + strconv.Itoa(translation.ID), "{}"},
	}
	for _, req := range requests {
		t.Run(req.method+" "+req.path+" "+req.body, func(t *testing.T) {
			assertError(t, serve(s, req.method, req.path, req.body, playerCookie), http.StatusNotFound, httpapi.CodeNotFound)
		})
	}

	if w := serve(s, http.MethodGet, "/api/words?lang=source", "", playerCookie); !strings.Contains(w.Body.String(), "ciel") || strings.Contains(w.Body.String(), "mer") {
		t.Errorf("player's list = %s, want ciel only", w.Body)
	}
	if got := sheet(t, s, gm, mer.ID); len(got.Translations) != 1 || got.Translations[0].Note != "" {
		t.Errorf("GM's mer after the player's requests = %+v, want its translation, without a note", got)
	}
}

// TestDictionaryLifecycle follows a word from its creation to its deletion,
// through a rename that collides, the merge it leads to, and its links.
func TestDictionaryLifecycle(t *testing.T) {
	s := newTestServer(t)
	gm := login(t, s)

	mer := addWord(t, s, gm, "source", "mer")
	mere := addWord(t, s, gm, "source", "mère")
	ailo := addWord(t, s, gm, "con", "ailo")
	assertError(t, serve(s, http.MethodPost, "/api/words", `{"lang": "source", "text": "Mer"}`, gm), http.StatusConflict, httpapi.CodeAlreadyExists)

	merPath := "/api/words/" + strconv.Itoa(mer.ID)
	if w := serve(s, http.MethodPost, merPath+"/translations", `{"word_id": `+strconv.Itoa(ailo.ID)+`}`, gm); w.Code != http.StatusNoContent {
		t.Fatalf("linking an existing word = %d %s, want 204", w.Code, w.Body)
	}
	if w := serve(s, http.MethodPost, merPath+"/translations", `{"text": "vora"}`, gm); w.Code != http.StatusNoContent {
		t.Fatalf("linking a new word = %d %s, want 204", w.Code, w.Body)
	}
	if got := sheet(t, s, gm, mer.ID); len(got.Translations) != 2 || got.Translations[1].Word.Text != "vora" || got.Translations[1].Origin != "manual" {
		t.Fatalf("mer's sheet = %+v, want ailo then vora, manual", got)
	}

	vora := sheet(t, s, gm, mer.ID).Translations[1]
	if w := serve(s, http.MethodPut, "/api/translations/"+strconv.Itoa(vora.ID)+"/note", `{"note": "au sens figuré"}`, gm); w.Code != http.StatusNoContent {
		t.Fatalf("set note = %d %s, want 204", w.Code, w.Body)
	}
	if got := sheet(t, s, gm, mer.ID).Translations[1]; got.Note != "au sens figuré" {
		t.Fatalf("vora's translation = %+v, want its note", got)
	}

	w := serve(s, http.MethodPut, merPath+"/text", `{"text": "Mere"}`, gm)
	var conflict struct {
		Code    httpapi.ErrorCode `json:"error"`
		Details struct {
			ExistingID int `json:"existing_id"`
		} `json:"details"`
	}
	decode(t, w, &conflict)
	if w.Code != http.StatusConflict || conflict.Code != httpapi.CodeAlreadyExists || conflict.Details.ExistingID != mere.ID {
		t.Fatalf("rename into mère = %d %+v, want 409 already_exists with id %d", w.Code, conflict, mere.ID)
	}
	assertError(t, serve(s, http.MethodPost, merPath+"/merge", `{"into": `+strconv.Itoa(ailo.ID)+`}`, gm), http.StatusBadRequest, httpapi.CodeInvalidRequest)
	if w := serve(s, http.MethodPost, merPath+"/merge", `{"into": `+strconv.Itoa(conflict.Details.ExistingID)+`}`, gm); w.Code != http.StatusNoContent {
		t.Fatalf("merge = %d %s, want 204", w.Code, w.Body)
	}
	assertError(t, serve(s, http.MethodGet, merPath, "", gm), http.StatusNotFound, httpapi.CodeNotFound)
	merged := sheet(t, s, gm, mere.ID)
	if len(merged.Translations) != 2 {
		t.Fatalf("mère after the merge = %+v, want mer's 2 translations", merged)
	}

	if w := serve(s, http.MethodDelete, "/api/translations/"+strconv.Itoa(merged.Translations[0].ID), "{}", gm); w.Code != http.StatusNoContent {
		t.Fatalf("unlink = %d, want 204", w.Code)
	}
	if got := sheet(t, s, gm, ailo.ID); len(got.Translations) != 0 {
		t.Errorf("ailo after the unlink = %+v, want no translation", got)
	}

	mereKind := serve(s, http.MethodPut, "/api/words/"+strconv.Itoa(mere.ID)+"/kind", `{"kind": "prefix"}`, gm)
	if mereKind.Code != http.StatusOK || len(sheet(t, s, gm, mere.ID).Translations) != 0 {
		t.Fatalf("change kind = %d %s, want 200 and no translation left", mereKind.Code, mereKind.Body)
	}

	if w := serve(s, http.MethodDelete, "/api/words/"+strconv.Itoa(mere.ID), "{}", gm); w.Code != http.StatusNoContent {
		t.Fatalf("delete = %d, want 204", w.Code)
	}
	if w := serve(s, http.MethodGet, "/api/words?lang=source", "", gm); !strings.Contains(w.Body.String(), `"words":[]`) {
		t.Errorf("source words after the delete = %s, want none", w.Body)
	}
}

// TestTokens checks that QUERY reaches its route, past the middlewares.
func TestTokens(t *testing.T) {
	s := newTestServer(t)
	gm := login(t, s)
	mer := addWord(t, s, gm, "source", "mer")
	if w := serve(s, http.MethodPost, "/api/words/"+strconv.Itoa(mer.ID)+"/translations", `{"text": "ailo"}`, gm); w.Code != http.StatusNoContent {
		t.Fatalf("adding translation = %d %s, want 204", w.Code, w.Body)
	}

	if w := serve(s, "QUERY", "/api/tokens", `{"lang": "source", "text": "la mer"}`, gm); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"text":"ailo"`) {
		t.Errorf("tokens = %d %s, want 200 with ailo", w.Code, w.Body)
	}
	if w := serve(s, http.MethodGet, "/api/suggestions?lang=source&search=me", "", gm); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"text":"mer"`) {
		t.Errorf("suggestions = %d %s, want 200 with mer", w.Code, w.Body)
	}
	playerCookie := sessionCookieOf(loginWithLink(s, createPlayer(t, s, gm, "Ana").LoginLink))
	addWord(t, s, playerCookie, "con", "ailo")
	if w := serve(s, "QUERY", "/api/players/vocabulary", `{"words": ["ailo", "vora"]}`, gm); w.Code != http.StatusOK || !strings.Contains(w.Body.String(), `"name":"Ana","translated":[],"untranslated":["ailo"],"unknown":["vora"]`) {
		t.Errorf("players vocabulary = %d %s, want 200 with Ana's ailo untranslated", w.Code, w.Body)
	}
}
