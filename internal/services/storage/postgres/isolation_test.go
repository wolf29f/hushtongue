package postgres_test

import (
	"errors"
	"testing"

	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// TestIsolation acts as another user on the words, links and saved texts of f.user: each
// call must report them as missing and leave them untouched.
func TestIsolation(t *testing.T) {
	f := newFixture(t)
	mer := f.word(t, "source", "mer", "root")
	ailo := f.word(t, "con", "ailo", "root")
	merAilo := f.translation(t, mer, ailo, "manual")
	saved := f.saveText(t, "la mer", "")

	other := f.otherUser(t)
	ciel := other.word(t, "source", "ciel", "root")
	vora := other.word(t, "con", "vora", "root")

	tests := map[string]func() error{
		"Word": func() error {
			_, err := other.store.Word(t.Context(), other.user, mer)
			return err
		},
		"SaveWord": func() error {
			_, err := other.store.SaveWord(t.Context(), other.user, storage.Word{ID: mer, Language: "source", Text: "terre", Kind: "root"})
			return err
		},
		"MergeWords from": func() error {
			return other.store.MergeWords(t.Context(), other.user, mer, ciel)
		},
		"MergeWords into": func() error {
			return other.store.MergeWords(t.Context(), other.user, ciel, mer)
		},
		"DeleteWord": func() error {
			return other.store.DeleteWord(t.Context(), other.user, mer)
		},
		"ChangeWordKind": func() error {
			_, err := other.store.ChangeWordKind(t.Context(), other.user, mer, "prefix")
			return err
		},
		"ListTranslations": func() error {
			_, err := other.store.ListTranslations(t.Context(), other.user, mer)
			return err
		},
		"DeleteTranslation": func() error {
			return other.store.DeleteTranslation(t.Context(), other.user, merAilo)
		},
		"SetTranslationNote": func() error {
			return other.store.SetTranslationNote(t.Context(), other.user, merAilo, "note")
		},
		"AddTranslation from": func() error {
			return other.store.AddTranslation(t.Context(), other.user, mer, vora)
		},
		"AddTranslation to": func() error {
			return other.store.AddTranslation(t.Context(), other.user, ciel, ailo)
		},
		"AddTranslationWord": func() error {
			return other.store.AddTranslationWord(t.Context(), other.user, mer, "terra")
		},
		"SavedText": func() error {
			_, err := other.store.SavedText(t.Context(), other.user, saved.ID)
			return err
		},
		"UpdateSavedText": func() error {
			_, err := other.store.UpdateSavedText(t.Context(), other.user, storage.SavedText{ID: saved.ID, Language: "source", Content: "le ciel"})
			return err
		},
		"DeleteSavedText": func() error {
			return other.store.DeleteSavedText(t.Context(), other.user, saved.ID)
		},
		"SaveGeneratedTranslation word": func() error {
			return other.store.SaveGeneratedTranslation(t.Context(), other.user, mer, []storage.TranslationPart{
				{Kind: "root", Source: "mer", Con: "kalo"},
			})
		},
		"SaveGeneratedTranslation linked parts": func() error {
			return other.store.SaveGeneratedTranslation(t.Context(), other.user, ciel, []storage.TranslationPart{
				{Kind: "root", SourceID: mer, Source: "mer", ConID: ailo, Con: "ailo"},
			})
		},
		"SaveGeneratedTranslation part": func() error {
			return other.store.SaveGeneratedTranslation(t.Context(), other.user, ciel, []storage.TranslationPart{
				{Kind: "root", SourceID: ciel, Source: "ciel", ConID: ailo, Con: "ailo"},
			})
		},
	}
	for name, call := range tests {
		t.Run(name, func(t *testing.T) {
			if err := call(); !errors.Is(err, storage.ErrNotFound) {
				t.Errorf("error = %v, want ErrNotFound", err)
			}

			word, err := f.store.Word(t.Context(), f.user, mer)
			if err != nil || word.Text != "mer" || word.Kind != "root" {
				t.Errorf("Word(mer) = %+v, %v, want it unchanged", word, err)
			}
			f.assertTranslations(t, mer, "ailo")
			other.assertTranslations(t, ciel)
			if text, err := f.store.SavedText(t.Context(), f.user, saved.ID); err != nil || text != saved {
				t.Errorf("SavedText(saved) = %+v, %v, want it unchanged", text, err)
			}
		})
	}

	t.Run("lists only the user's words and links", func(t *testing.T) {
		words, err := other.store.ListAllWords(t.Context(), other.user, storage.LangSource)
		if err != nil || len(words) != 1 || words[0].ID != ciel {
			t.Errorf("ListAllWords() = %v, %v, want ciel only", words, err)
		}
		entries, err := other.store.LookupRoots(t.Context(), other.user, storage.LangSource, []string{"mer", "ciel"})
		if err != nil || len(entries) != 1 || len(entries["ciel"].Translations) != 0 {
			t.Errorf("LookupRoots() = %v, %v, want ciel only, untranslated", entries, err)
		}
		texts, err := other.store.ListSavedTexts(t.Context(), other.user, "mer")
		if err != nil || len(texts) != 0 {
			t.Errorf("ListSavedTexts(mer) = %v, %v, want none", texts, err)
		}
		completed, _, err := other.store.SuggestRoots(t.Context(), other.user, storage.LangSource, "mer", 5)
		if err != nil || len(completed) != 0 {
			t.Errorf("SuggestRoots(mer) = %v, %v, want nothing", completed, err)
		}
		leading, err := other.store.LeadingWords(t.Context(), other.user, storage.LangSource, storage.KindRoot, "merci")
		if err != nil || len(leading) != 0 {
			t.Errorf("LeadingWords(merci) = %v, %v, want nothing", leading, err)
		}
		matching, _, err := other.store.CompleteWords(t.Context(), other.user, storage.LangSource, storage.KindRoot, "me", 5)
		if err != nil || len(matching) != 0 {
			t.Errorf("CompleteWords(me) = %v, %v, want nothing", matching, err)
		}
	})
}
