package postgres_test

import (
	"testing"

	"github.com/wolf29f/hushtongue/internal/services/storage"
)

func TestImportDictionary(t *testing.T) {
	words := []storage.ImportedWord{
		{ID: 1, Language: "source", Text: "Mer", Kind: "root"},
		{ID: 2, Language: "con", Text: "ailo", Kind: "root"},
		{ID: 3, Language: "source", Text: "re", Kind: "prefix"},
	}
	translations := []storage.ImportedTranslation{
		{SourceID: 1, ConID: 2, Origin: "generated"},
	}

	t.Run("adds what the dictionary misses, matching the stored words", func(t *testing.T) {
		f := newFixture(t)
		mer := f.word(t, "source", "mer", "root")

		got, err := f.store.ImportDictionary(t.Context(), f.user, words, translations)
		if err != nil {
			t.Fatalf("ImportDictionary() failed: %v", err)
		}
		if want := (storage.ImportResult{Words: 2, Translations: 1}); got != want {
			t.Errorf("ImportDictionary() = %+v, want %+v", got, want)
		}
		f.assertTranslations(t, mer, "ailo")
		f.assertOrigin(t, mer, f.findWord(t, "con", "ailo", "root"), "generated")
		f.findWord(t, "source", "re", "prefix")
	})

	t.Run("adds nothing when imported again", func(t *testing.T) {
		f := newFixture(t)
		if _, err := f.store.ImportDictionary(t.Context(), f.user, words, translations); err != nil {
			t.Fatalf("ImportDictionary() failed: %v", err)
		}

		got, err := f.store.ImportDictionary(t.Context(), f.user, words, translations)
		if err != nil {
			t.Fatalf("ImportDictionary() failed: %v", err)
		}
		if got != (storage.ImportResult{}) {
			t.Errorf("second ImportDictionary() = %+v, want nothing added", got)
		}
	})

	t.Run("leaves the dictionaries of the other users", func(t *testing.T) {
		f := newFixture(t)
		other := f.otherUser(t)
		other.word(t, "source", "mer", "root")

		got, err := f.store.ImportDictionary(t.Context(), f.user, words, translations)
		if err != nil {
			t.Fatalf("ImportDictionary() failed: %v", err)
		}
		if want := (storage.ImportResult{Words: 3, Translations: 1}); got != want {
			t.Errorf("ImportDictionary() = %+v, want %+v", got, want)
		}
	})
}
