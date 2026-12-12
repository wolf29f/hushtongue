package dictimport

import (
	"context"
	"encoding/base64"
	"encoding/json/v2"
	"fmt"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// fakeStore records the last import it got and answers with result.
type fakeStore struct {
	words        []storage.ImportedWord
	translations []storage.ImportedTranslation
	result       storage.ImportResult
}

func (s *fakeStore) ImportDictionary(_ context.Context, _ int, words []storage.ImportedWord, translations []storage.ImportedTranslation) (storage.ImportResult, error) {
	s.words, s.translations = words, translations
	return s.result, nil
}

// serve sends the export file to the import route, as a logged in user.
func serve(store *fakeStore, file string) *httptest.ResponseRecorder {
	body := `{"file": "` + base64.StdEncoding.EncodeToString([]byte(file)) + `"}`
	r := httptest.NewRequest(http.MethodPost, "/api/import", strings.NewReader(body))
	r = r.WithContext(httpapi.WithUser(r.Context(), storage.User{ID: 1, Name: "Ana", Role: storage.RolePlayer}))
	w := httptest.NewRecorder()
	New(store).Import(w, r)
	return w
}

func TestImport(t *testing.T) {
	t.Run("imports the words and translations of the file", func(t *testing.T) {
		store := &fakeStore{result: storage.ImportResult{Words: 2, Translations: 1}}

		w := serve(store, `{
			"format": "hushtongue-export",
			"version": 1,
			"words": [
				{"id": 1, "lang": "source", "text": " mer ", "kind": "root"},
				{"id": 2, "lang": "con", "text": "ailo", "kind": "root"}
			],
			"translations": [{"source": 1, "con": 2, "origin": "generated"}]
		}`)

		var body importResponse
		if err := json.UnmarshalRead(w.Body, &body); err != nil {
			t.Fatalf("decoding body %s: %v", w.Body, err)
		}
		if w.Code != http.StatusOK || body != (importResponse{Words: 2, Translations: 1}) {
			t.Errorf("import = %d %+v, want 200 with 2 words and 1 translation", w.Code, body)
		}
		wantWords := []storage.ImportedWord{
			{ID: 1, Language: "source", Text: "mer", Kind: "root"},
			{ID: 2, Language: "con", Text: "ailo", Kind: "root"},
		}
		if !slices.Equal(store.words, wantWords) {
			t.Errorf("imported words = %+v, want %+v", store.words, wantWords)
		}
		wantTranslations := []storage.ImportedTranslation{{SourceID: 1, ConID: 2, Origin: "generated"}}
		if !slices.Equal(store.translations, wantTranslations) {
			t.Errorf("imported translations = %+v, want %+v", store.translations, wantTranslations)
		}
	})

	word := func(id int, lang, text, kind string) string {
		file, _ := json.Marshal(exportWord{ID: id, Language: lang, Text: text, Kind: kind})
		return string(file)
	}
	file := func(version int, words []string, translations string) string {
		return fmt.Sprintf(`{"format": "hushtongue-export", "version": %d, "words": [%s], "translations": [%s]}`,
			version, strings.Join(words, ","), translations)
	}
	mer, ailo := word(1, "source", "mer", "root"), word(2, "con", "ailo", "root")
	tests := []struct {
		name string
		file string
	}{
		{"a file that isn't JSON", "mer;ailo"},
		{"another format", `{"format": "other", "version": 1}`},
		{"another version", file(2, []string{mer}, "")},
		{"an unknown language", file(1, []string{word(1, "en", "sea", "root")}, "")},
		{"an unknown kind", file(1, []string{word(1, "source", "mer", "verb")}, "")},
		{"an empty word", file(1, []string{word(1, "source", " ", "root")}, "")},
		{"a too long word", file(1, []string{word(1, "source", strings.Repeat("a", storage.MaxWordLength+1), "root")}, "")},
		{"two words with the same id", file(1, []string{mer, word(1, "con", "ailo", "root")}, "")},
		{"a translation to a missing word", file(1, []string{mer}, `{"source": 1, "con": 2, "origin": "manual"}`)},
		{"a translation the wrong way round", file(1, []string{mer, ailo}, `{"source": 2, "con": 1, "origin": "manual"}`)},
		{"an unknown origin", file(1, []string{mer, ailo}, `{"source": 1, "con": 2, "origin": "copied"}`)},
	}
	for _, tt := range tests {
		t.Run("refuses "+tt.name, func(t *testing.T) {
			store := &fakeStore{}

			w := serve(store, tt.file)

			var body httpapi.Error
			if err := json.UnmarshalRead(w.Body, &body); err != nil {
				t.Fatalf("decoding body %s: %v", w.Body, err)
			}
			if w.Code != http.StatusBadRequest || body.Code != httpapi.CodeInvalidImportFile {
				t.Errorf("response = %d %s, want 400 %s", w.Code, body.Code, httpapi.CodeInvalidImportFile)
			}
			if store.words != nil {
				t.Errorf("imported %+v, want nothing", store.words)
			}
		})
	}
}
