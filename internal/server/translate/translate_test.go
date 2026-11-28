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

// fakeStore answers with entries and completed, and records the last
// completion it got.
type fakeStore struct {
	entries   map[string]storage.Entry
	completed []storage.Word
	prefix    string
	limit     int
}

func (s *fakeStore) LookupRoots(_ context.Context, _ int, _ string, _ []string) (map[string]storage.Entry, error) {
	return s.entries, nil
}

func (s *fakeStore) CompleteRoots(_ context.Context, _ int, _, prefix string, limit int) ([]storage.Word, bool, error) {
	s.prefix, s.limit = prefix, limit
	return s.completed, true, nil
}

// serve sends the request to handler, as a logged in user.
func serve(handler http.HandlerFunc, method, target, body string) *httptest.ResponseRecorder {
	r := httptest.NewRequest(method, target, strings.NewReader(body))
	r = r.WithContext(httpapi.WithUser(r.Context(), storage.User{ID: 1, Name: "Ana", Role: storage.RolePlayer}))
	w := httptest.NewRecorder()
	handler(w, r)
	return w
}

func TestTranslate(t *testing.T) {
	t.Run("tells the status and translations of each token", func(t *testing.T) {
		store := &fakeStore{entries: map[string]storage.Entry{
			"mer":   {Word: storage.Word{ID: 1, Text: "mer"}, Translations: []storage.Translation{{ID: 7, Word: storage.Word{ID: 2, Text: "ailo"}, Note: "vague"}}},
			"terre": {Word: storage.Word{ID: 3, Text: "terre"}},
			",":     {Word: storage.Word{ID: 4, Text: ","}, Translations: []storage.Translation{{ID: 8, Word: storage.Word{ID: 5, Text: "?"}}}},
		}}

		w := serve(New(store).Translate, "QUERY", "/api/translate", `{"lang": "source", "text": "Mer, terre ciel"}`)

		want := `[{"space":"","text":"Mer","symbol":false,"status":"translated","word_id":1,"translations":[{"id":7,"word":{"id":2,"text":"ailo"},"symbol":false,"note":"vague"}]},` +
			`{"space":"","text":",","symbol":true,"status":"translated","word_id":4,"translations":[{"id":8,"word":{"id":5,"text":"?"},"symbol":true,"note":""}]},` +
			`{"space":" ","text":"terre","symbol":false,"status":"untranslated","word_id":3,"translations":[]},` +
			`{"space":" ","text":"ciel","symbol":false,"status":"unknown","translations":[]}]`
		if got := strings.TrimSpace(w.Body.String()); w.Code != http.StatusOK || got != want {
			t.Errorf("translate = %d %s, want 200 %s", w.Code, got, want)
		}
	})

	t.Run("refuses an unknown language", func(t *testing.T) {
		w := serve(New(&fakeStore{}).Translate, "QUERY", "/api/translate", `{"lang": "en", "text": "sea"}`)

		if w.Code != http.StatusBadRequest || !strings.Contains(w.Body.String(), string(httpapi.CodeInvalidRequest)) {
			t.Errorf("translate = %d %s, want 400 %s", w.Code, w.Body, httpapi.CodeInvalidRequest)
		}
	})
}

func TestComplete(t *testing.T) {
	store := &fakeStore{completed: []storage.Word{{ID: 1, Text: "mer"}}}

	w := serve(New(store).Complete, http.MethodGet, "/api/complete?lang=source&search=+me+", "")

	if got, want := strings.TrimSpace(w.Body.String()), `{"words":[{"id":1,"text":"mer"}],"more":true}`; w.Code != http.StatusOK || got != want {
		t.Errorf("complete = %d %s, want 200 %s", w.Code, got, want)
	}
	if store.prefix != "me" || store.limit != maxSuggestions {
		t.Errorf("completed %q with limit %d, want me with %d", store.prefix, store.limit, maxSuggestions)
	}
}
