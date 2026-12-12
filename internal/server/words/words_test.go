package words

import (
	"context"
	"encoding/json/v2"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

const userID = 1

// fakeStore keeps the words of userID in memory, in insertion order. When
// err is set, every call fails with it.
type fakeStore struct {
	words        []storage.Word
	translations map[int][]storage.Translation // by word id
	merged       [2]int                        // from and into ids of the last merge
	listed       listed                        // the last list asked
	err          error
}

func newFakeStore(words ...storage.Word) *fakeStore {
	for i := range words {
		words[i].Normalized = storage.Normalize(words[i].Text)
	}
	return &fakeStore{words: words, translations: make(map[int][]storage.Translation)}
}

// find returns the position of the user's word, or -1.
func (s *fakeStore) find(callerID, id int) int {
	if callerID != userID {
		return -1
	}
	return slices.IndexFunc(s.words, func(word storage.Word) bool { return word.ID == id })
}

// existing returns the id of another word like word, or 0.
func (s *fakeStore) existing(word storage.Word) int {
	for _, other := range s.words {
		if other.ID != word.ID && other.Language == word.Language && other.Normalized == word.Normalized && other.Kind == word.Kind {
			return other.ID
		}
	}
	return 0
}

type listed struct {
	language, search string
	limit, offset    int
}

func (s *fakeStore) ListWords(_ context.Context, _ int, language, search string, limit, offset int) ([]storage.Word, int, error) {
	s.listed = listed{language, search, limit, offset}
	return s.words, 120, s.err
}

func (s *fakeStore) AddWord(_ context.Context, _ int, language, text string) (storage.Word, error) {
	if s.err != nil {
		return storage.Word{}, s.err
	}
	word := storage.Word{ID: len(s.words) + 1, Language: language, Text: text, Normalized: storage.Normalize(text), Kind: storage.KindRoot}
	if id := s.existing(word); id != 0 {
		return storage.Word{}, &storage.WordExistsError{ExistingID: id}
	}
	s.words = append(s.words, word)
	return word, nil
}

func (s *fakeStore) Word(_ context.Context, callerID, id int) (storage.Word, error) {
	if s.err != nil {
		return storage.Word{}, s.err
	}
	i := s.find(callerID, id)
	if i < 0 {
		return storage.Word{}, storage.ErrNotFound
	}
	return s.words[i], nil
}

func (s *fakeStore) SaveWord(_ context.Context, callerID int, word storage.Word) (storage.Word, error) {
	if s.err != nil {
		return storage.Word{}, s.err
	}
	i := s.find(callerID, word.ID)
	if i < 0 {
		return storage.Word{}, storage.ErrNotFound
	}
	word.Normalized = storage.Normalize(word.Text)
	if id := s.existing(word); id != 0 {
		return storage.Word{}, &storage.WordExistsError{ExistingID: id}
	}
	s.words[i] = word
	return word, nil
}

func (s *fakeStore) MergeWords(_ context.Context, _ int, fromID, intoID int) error {
	if s.err != nil {
		return s.err
	}
	s.merged = [2]int{fromID, intoID}
	return nil
}

func (s *fakeStore) DeleteWord(_ context.Context, callerID, id int) error {
	if s.err != nil {
		return s.err
	}
	i := s.find(callerID, id)
	if i < 0 {
		return storage.ErrNotFound
	}
	s.words = slices.Delete(s.words, i, i+1)
	return nil
}

func (s *fakeStore) ChangeWordKind(_ context.Context, callerID, id int, kind string) (storage.Word, error) {
	if s.err != nil {
		return storage.Word{}, s.err
	}
	i := s.find(callerID, id)
	if i < 0 {
		return storage.Word{}, storage.ErrNotFound
	}
	s.words[i].Kind = kind
	delete(s.translations, id)
	return s.words[i], nil
}

func (s *fakeStore) ListTranslations(_ context.Context, callerID, wordID int) ([]storage.Translation, error) {
	if s.err != nil {
		return nil, s.err
	}
	if s.find(callerID, wordID) < 0 {
		return nil, storage.ErrNotFound
	}
	return s.translations[wordID], nil
}

// serve sends the request to the words routes, as userID.
func serve(h *Handlers, method, path, body string) *httptest.ResponseRecorder {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/words", h.List)
	mux.HandleFunc("POST /api/words", h.Add)
	mux.HandleFunc("GET /api/words/{id}", h.Get)
	mux.HandleFunc("PUT /api/words/{id}/text", h.Rename)
	mux.HandleFunc("DELETE /api/words/{id}", h.Delete)
	mux.HandleFunc("POST /api/words/{id}/merge", h.Merge)
	mux.HandleFunc("PUT /api/words/{id}/kind", h.ChangeKind)

	r := httptest.NewRequest(method, path, strings.NewReader(body))
	r = r.WithContext(httpapi.WithUser(r.Context(), storage.User{ID: userID, Name: "mj", Role: storage.RoleGM}))
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, r)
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

func TestList(t *testing.T) {
	t.Run("lists the words of the language matching search", func(t *testing.T) {
		store := newFakeStore(storage.Word{ID: 3, Language: "source", Text: "Éléphant", Kind: "root"})

		w := serve(New(store), http.MethodGet, "/api/words?lang=source&search=+ele+&page=2", "")

		var body listResponse
		decode(t, w, &body)
		want := []wordResponse{{ID: 3, Language: "source", Text: "Éléphant", Kind: "root"}}
		if w.Code != http.StatusOK || !slices.Equal(body.Words, want) || body.Total != 120 || body.Pages != 3 {
			t.Errorf("list = %d %+v, want 200 %+v of 120 words on 3 pages", w.Code, body, want)
		}
		if want := (listed{"source", "ele", pageSize, pageSize}); store.listed != want {
			t.Errorf("listed = %+v, want %+v", store.listed, want)
		}
	})

	t.Run("refuses an invalid page", func(t *testing.T) {
		assertError(t, serve(New(newFakeStore()), http.MethodGet, "/api/words?lang=con&page=0", ""), http.StatusBadRequest, httpapi.CodeInvalidRequest)
		assertError(t, serve(New(newFakeStore()), http.MethodGet, "/api/words?lang=con&page=9223372036854775807", ""), http.StatusBadRequest, httpapi.CodeInvalidRequest)
	})

	t.Run("refuses an unknown language", func(t *testing.T) {
		assertError(t, serve(New(newFakeStore()), http.MethodGet, "/api/words?lang=en", ""), http.StatusBadRequest, httpapi.CodeInvalidRequest)
	})
}

func TestAdd(t *testing.T) {
	t.Run("adds a root", func(t *testing.T) {
		h := New(newFakeStore())

		w := serve(h, http.MethodPost, "/api/words", `{"lang": "con", "text": "  ailo  "}`)

		var body wordResponse
		decode(t, w, &body)
		want := wordResponse{ID: 1, Language: "con", Text: "ailo", Kind: "root"}
		if w.Code != http.StatusCreated || body != want {
			t.Errorf("add = %d %+v, want 201 %+v", w.Code, body, want)
		}
	})

	t.Run("refuses a root already there", func(t *testing.T) {
		h := New(newFakeStore(storage.Word{ID: 1, Language: "source", Text: "Mer", Kind: "root"}))

		assertError(t, serve(h, http.MethodPost, "/api/words", `{"lang": "source", "text": "mer"}`), http.StatusConflict, httpapi.CodeAlreadyExists)
	})

	t.Run("refuses an empty or too long word, or an unknown language", func(t *testing.T) {
		h := New(newFakeStore())

		assertError(t, serve(h, http.MethodPost, "/api/words", `{"lang": "con", "text": " "}`), http.StatusBadRequest, httpapi.CodeWordRequired)
		assertError(t, serve(h, http.MethodPost, "/api/words", `{"lang": "con", "text": "`+strings.Repeat("é", storage.MaxWordLength+1)+`"}`), http.StatusBadRequest, httpapi.CodeWordTooLong)
		assertError(t, serve(h, http.MethodPost, "/api/words", `{"lang": "en", "text": "sea"}`), http.StatusBadRequest, httpapi.CodeInvalidRequest)
	})
}

func TestGet(t *testing.T) {
	store := newFakeStore(storage.Word{ID: 1, Language: "source", Text: "mer", Kind: "root"})
	store.translations[1] = []storage.Translation{
		{ID: 7, Word: storage.WordRef{ID: 2, Text: "ailo"}, Origin: "generated", Note: "au sens figuré"},
		{ID: 8, Word: storage.WordRef{ID: 3, Text: "vora"}, Origin: "manual"},
	}
	h := New(store)

	t.Run("answers the sheet of the word", func(t *testing.T) {
		w := serve(h, http.MethodGet, "/api/words/1", "")

		var body wordSheetResponse
		decode(t, w, &body)
		want := []translationResponse{
			{ID: 7, Word: wordRefResponse{ID: 2, Text: "ailo"}, Origin: "generated", Note: "au sens figuré"},
			{ID: 8, Word: wordRefResponse{ID: 3, Text: "vora"}, Origin: "manual"},
		}
		if w.Code != http.StatusOK || body.Text != "mer" || body.Language != "source" || !slices.Equal(body.Translations, want) {
			t.Errorf("get = %d %+v, want 200 mer with %+v", w.Code, body, want)
		}
	})

	t.Run("answers an empty list of translations", func(t *testing.T) {
		h := New(newFakeStore(storage.Word{ID: 1, Language: "con", Text: "ailo", Kind: "root"}))

		if w := serve(h, http.MethodGet, "/api/words/1", ""); !strings.Contains(w.Body.String(), `"translations":[]`) {
			t.Errorf("get = %s, want an empty list of translations", w.Body)
		}
	})

	t.Run("answers a missing word", func(t *testing.T) {
		assertError(t, serve(h, http.MethodGet, "/api/words/9", ""), http.StatusNotFound, httpapi.CodeNotFound)
	})
}

func TestRename(t *testing.T) {
	t.Run("changes the text", func(t *testing.T) {
		store := newFakeStore(storage.Word{ID: 1, Language: "source", Text: "mer", Kind: "root"})
		h := New(store)

		w := serve(h, http.MethodPut, "/api/words/1/text", `{"text": " Mère "}`)

		var body wordResponse
		decode(t, w, &body)
		if w.Code != http.StatusOK || body.Text != "Mère" || store.words[0].Text != "Mère" {
			t.Errorf("rename = %d %+v, want 200 Mère", w.Code, body)
		}
	})

	t.Run("refuses the spelling of another word", func(t *testing.T) {
		h := New(newFakeStore(
			storage.Word{ID: 1, Language: "source", Text: "mer", Kind: "root"},
			storage.Word{ID: 2, Language: "source", Text: "mère", Kind: "root"},
		))

		assertError(t, serve(h, http.MethodPut, "/api/words/1/text", `{"text": "Mere"}`), http.StatusConflict, httpapi.CodeAlreadyExists)
	})

	t.Run("refuses an empty word", func(t *testing.T) {
		h := New(newFakeStore(storage.Word{ID: 1, Language: "source", Text: "mer", Kind: "root"}))

		assertError(t, serve(h, http.MethodPut, "/api/words/1/text", `{"text": ""}`), http.StatusBadRequest, httpapi.CodeWordRequired)
	})

	t.Run("answers a missing word", func(t *testing.T) {
		assertError(t, serve(New(newFakeStore()), http.MethodPut, "/api/words/9/text", `{"text": "mer"}`), http.StatusNotFound, httpapi.CodeNotFound)
	})
}

func TestMerge(t *testing.T) {
	t.Run("merges the word into the other", func(t *testing.T) {
		store := newFakeStore()
		h := New(store)

		if w := serve(h, http.MethodPost, "/api/words/1/merge", `{"into": 2}`); w.Code != http.StatusNoContent {
			t.Errorf("merge = %d %s, want 204", w.Code, w.Body)
		}
		if store.merged != [2]int{1, 2} {
			t.Errorf("merged = %v, want 1 into 2", store.merged)
		}
	})

	for _, err := range []error{storage.ErrSameWord, storage.ErrDifferentLanguages} {
		t.Run("refuses "+err.Error(), func(t *testing.T) {
			store := newFakeStore()
			store.err = err

			assertError(t, serve(New(store), http.MethodPost, "/api/words/1/merge", `{"into": 2}`), http.StatusBadRequest, httpapi.CodeInvalidRequest)
		})
	}
}

func TestDelete(t *testing.T) {
	store := newFakeStore(storage.Word{ID: 1, Language: "source", Text: "mer", Kind: "root"})
	h := New(store)

	if w := serve(h, http.MethodDelete, "/api/words/1", ""); w.Code != http.StatusNoContent || len(store.words) != 0 {
		t.Errorf("delete = %d, want 204 and no word left", w.Code)
	}
	assertError(t, serve(h, http.MethodDelete, "/api/words/1", ""), http.StatusNotFound, httpapi.CodeNotFound)
}

func TestChangeKind(t *testing.T) {
	t.Run("sets the kind", func(t *testing.T) {
		h := New(newFakeStore(storage.Word{ID: 1, Language: "source", Text: "mé", Kind: "root"}))

		w := serve(h, http.MethodPut, "/api/words/1/kind", `{"kind": "prefix"}`)

		var body wordResponse
		decode(t, w, &body)
		if w.Code != http.StatusOK || body.Kind != "prefix" {
			t.Errorf("change kind = %d %+v, want 200 prefix", w.Code, body)
		}
	})

	t.Run("refuses an unknown kind", func(t *testing.T) {
		h := New(newFakeStore(storage.Word{ID: 1, Language: "source", Text: "mé", Kind: "root"}))

		assertError(t, serve(h, http.MethodPut, "/api/words/1/kind", `{"kind": "infix"}`), http.StatusBadRequest, httpapi.CodeInvalidRequest)
	})
}
