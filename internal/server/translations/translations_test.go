package translations

import (
	"context"
	"encoding/json/v2"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// fakeStore records the last call it got. When err is set, every call fails
// with it.
type fakeStore struct {
	call string
	err  error
}

func (s *fakeStore) AddTranslation(_ context.Context, _, wordID, targetID int) error {
	s.call = fmt.Sprintf("AddTranslation(%d, %d)", wordID, targetID)
	return s.err
}

func (s *fakeStore) AddTranslationWord(_ context.Context, _, wordID int, text string) error {
	s.call = fmt.Sprintf("AddTranslationWord(%d, %s)", wordID, text)
	return s.err
}

func (s *fakeStore) SetTranslationNote(_ context.Context, _, id int, note string) error {
	s.call = fmt.Sprintf("SetTranslationNote(%d, %q)", id, note)
	return s.err
}

func (s *fakeStore) DeleteTranslation(_ context.Context, _, id int) error {
	s.call = fmt.Sprintf("DeleteTranslation(%d)", id)
	return s.err
}

// serve sends the request to the translations routes, as a logged in user.
func serve(h *Handlers, method, path, body string) *httptest.ResponseRecorder {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /api/words/{id}/translations", h.Add)
	mux.HandleFunc("PUT /api/translations/{id}/note", h.SetNote)
	mux.HandleFunc("DELETE /api/translations/{id}", h.Delete)

	r := httptest.NewRequest(method, path, strings.NewReader(body))
	r = r.WithContext(httpapi.WithUser(r.Context(), storage.User{ID: 1, Name: "mj", Role: storage.RoleGM}))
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

func TestAdd(t *testing.T) {
	tests := []struct {
		name string
		body string
		want string
	}{
		{"an existing word", `{"word_id": 2}`, "AddTranslation(1, 2)"},
		{"a word by its text", `{"text": "  ailo  "}`, "AddTranslationWord(1, ailo)"},
	}
	for _, tt := range tests {
		t.Run("links "+tt.name, func(t *testing.T) {
			store := &fakeStore{}

			if w := serve(New(store), http.MethodPost, "/api/words/1/translations", tt.body); w.Code != http.StatusNoContent {
				t.Errorf("add = %d %s, want 204", w.Code, w.Body)
			}
			if store.call != tt.want {
				t.Errorf("call = %s, want %s", store.call, tt.want)
			}
		})
	}

	t.Run("wants either a word or a text", func(t *testing.T) {
		h := New(&fakeStore{})

		assertError(t, serve(h, http.MethodPost, "/api/words/1/translations", `{"text": " "}`), http.StatusBadRequest, httpapi.CodeWordRequired)
		assertError(t, serve(h, http.MethodPost, "/api/words/1/translations", `{"text": "`+strings.Repeat("a", storage.MaxWordLength+1)+`"}`), http.StatusBadRequest, httpapi.CodeWordTooLong)
		assertError(t, serve(h, http.MethodPost, "/api/words/1/translations", `{"word_id": 2, "text": "ailo"}`), http.StatusBadRequest, httpapi.CodeInvalidRequest)
	})

	t.Run("refuses two words of the same language", func(t *testing.T) {
		h := New(&fakeStore{err: storage.ErrSameLanguage})

		assertError(t, serve(h, http.MethodPost, "/api/words/1/translations", `{"word_id": 2}`), http.StatusBadRequest, httpapi.CodeInvalidRequest)
	})
}

func TestSetNote(t *testing.T) {
	store := &fakeStore{}
	if w := serve(New(store), http.MethodPut, "/api/translations/7/note", `{"note": "  au sens figuré  "}`); w.Code != http.StatusNoContent {
		t.Errorf("set note = %d %s, want 204", w.Code, w.Body)
	}
	if want := `SetTranslationNote(7, "au sens figuré")`; store.call != want {
		t.Errorf("call = %s, want %s", store.call, want)
	}

	assertError(t, serve(New(&fakeStore{err: storage.ErrNotFound}), http.MethodPut, "/api/translations/7/note", `{"note": ""}`), http.StatusNotFound, httpapi.CodeNotFound)
}

func TestDelete(t *testing.T) {
	store := &fakeStore{}
	if w := serve(New(store), http.MethodDelete, "/api/translations/7", ""); w.Code != http.StatusNoContent || store.call != "DeleteTranslation(7)" {
		t.Errorf("delete = %d %s, want 204 DeleteTranslation(7)", w.Code, store.call)
	}

	assertError(t, serve(New(&fakeStore{err: storage.ErrNotFound}), http.MethodDelete, "/api/translations/7", ""), http.StatusNotFound, httpapi.CodeNotFound)
}
