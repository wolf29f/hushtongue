package translate

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// fakeStore answers with sheets and suggested, and records the last
// suggestion it was asked for.
type fakeStore struct {
	sheets    map[string]storage.WordSheet
	suggested []storage.WordRef
	search    string
	limit     int
}

func (s *fakeStore) LookupRoots(_ context.Context, _ int, _ string, _ []string) (map[string]storage.WordSheet, error) {
	return s.sheets, nil
}

func (s *fakeStore) SuggestRoots(_ context.Context, _ int, _, search string, limit int) ([]storage.WordRef, bool, error) {
	s.search, s.limit = search, limit
	return s.suggested, true, nil
}

// serve sends the request to handler, as a logged in user.
func serve(handler http.HandlerFunc, method, target, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, target, strings.NewReader(body))
	r = r.WithContext(httpapi.WithUser(r.Context(), storage.User{ID: 1, Name: "Ana", Role: storage.RolePlayer}))
	w := httptest.NewRecorder()
	handler(w, r)
	return w
}

func TestReadTokens(t *testing.T) {
	t.Run("tells the status and translations of each token", func(t *testing.T) {
		store := &fakeStore{sheets: map[string]storage.WordSheet{
			"mer":   {Word: storage.WordRef{ID: 1, Text: "mer"}, Translations: []storage.Translation{{ID: 7, Word: storage.WordRef{ID: 2, Text: "ailo"}, Note: "vague"}}},
			"terre": {Word: storage.WordRef{ID: 3, Text: "terre"}},
			",":     {Word: storage.WordRef{ID: 4, Text: ","}, Translations: []storage.Translation{{ID: 8, Word: storage.WordRef{ID: 5, Text: "?"}}}},
		}}

		w := serve(New(store).ReadTokens, "QUERY", "/api/tokens", `{"lang": "source", "text": "Mer, terre ciel"}`)

		want := `[{"space":"","text":"Mer","symbol":false,"status":"translated","root_id":1,"translations":[{"id":7,"word":{"id":2,"text":"ailo"},"symbol":false,"origin":"","note":"vague"}]},` +
			`{"space":"","text":",","symbol":true,"status":"translated","root_id":4,"translations":[{"id":8,"word":{"id":5,"text":"?"},"symbol":true,"origin":"","note":""}]},` +
			`{"space":" ","text":"terre","symbol":false,"status":"untranslated","root_id":3,"translations":[]},` +
			`{"space":" ","text":"ciel","symbol":false,"status":"unknown","translations":[]}]`
		if got := strings.TrimSpace(w.Body.String()); w.Code != http.StatusOK || got != want {
			t.Errorf("tokens = %d %s, want 200 %s", w.Code, got, want)
		}
	})

	t.Run("refuses an unknown language", func(t *testing.T) {
		w := serve(New(&fakeStore{}).ReadTokens, "QUERY", "/api/tokens", `{"lang": "en", "text": "sea"}`)

		if w.Code != http.StatusBadRequest || !strings.Contains(w.Body.String(), string(httpapi.CodeInvalidRequest)) {
			t.Errorf("tokens = %d %s, want 400 %s", w.Code, w.Body, httpapi.CodeInvalidRequest)
		}
	})
}

func TestSuggest(t *testing.T) {
	store := &fakeStore{suggested: []storage.WordRef{{ID: 1, Text: "mer"}}}

	w := serve(New(store).Suggest, http.MethodGet, "/api/suggestions?lang=source&search=+me+", "")

	if got, want := strings.TrimSpace(w.Body.String()), `{"words":[{"id":1,"text":"mer"}],"more":true}`; w.Code != http.StatusOK || got != want {
		t.Errorf("suggestions = %d %s, want 200 %s", w.Code, got, want)
	}
	if store.search != "me" || store.limit != maxSuggestions {
		t.Errorf("suggested %q with limit %d, want me with %d", store.search, store.limit, maxSuggestions)
	}
}
