package postgres_test

import (
	"errors"
	"testing"

	"github.com/wolf29f/hushtongue/internal/services/storage"
)

func TestSavedTexts(t *testing.T) {
	t.Run("lists the most recently saved first, an update moving a text up", func(t *testing.T) {
		f := newFixture(t)
		first := f.saveText(t, "la mer", "")
		second := f.saveText(t, "le ciel", "")

		if _, err := f.store.UpdateSavedText(t.Context(), f.user, storage.SavedText{ID: first.ID, Language: "source", Content: "la mer bleue"}); err != nil {
			t.Fatalf("UpdateSavedText() failed: %v", err)
		}

		texts, err := f.store.ListSavedTexts(t.Context(), f.user)
		if err != nil {
			t.Fatalf("ListSavedTexts() failed: %v", err)
		}
		if len(texts) != 2 || texts[0].ID != first.ID || texts[1].ID != second.ID {
			t.Errorf("ListSavedTexts() = %+v, want the updated text first", texts)
		}
	})

	t.Run("replaces the whole text, an empty note removing it", func(t *testing.T) {
		f := newFixture(t)
		saved := f.saveText(t, "la mer", "scène 1")

		updated, err := f.store.UpdateSavedText(t.Context(), f.user, storage.SavedText{ID: saved.ID, Language: "con", Content: "ailo"})
		if err != nil {
			t.Fatalf("UpdateSavedText() failed: %v", err)
		}

		got, err := f.store.SavedText(t.Context(), f.user, saved.ID)
		if err != nil {
			t.Fatalf("SavedText() failed: %v", err)
		}
		if got != updated || got.Language != "con" || got.Content != "ailo" || got.Note != "" || !got.UpdatedAt.After(saved.UpdatedAt) {
			t.Errorf("SavedText() = %+v, want the replaced text %+v, without note", got, updated)
		}
	})

	t.Run("deletes a text", func(t *testing.T) {
		f := newFixture(t)
		saved := f.saveText(t, "la mer", "")

		if err := f.store.DeleteSavedText(t.Context(), f.user, saved.ID); err != nil {
			t.Fatalf("DeleteSavedText() failed: %v", err)
		}
		if _, err := f.store.SavedText(t.Context(), f.user, saved.ID); !errors.Is(err, storage.ErrNotFound) {
			t.Errorf("SavedText() error = %v, want ErrNotFound", err)
		}
	})
}

// saveText saves a text of the user, in the source language.
func (f fixture) saveText(t *testing.T, content, note string) storage.SavedText {
	t.Helper()
	text, err := f.store.AddSavedText(t.Context(), f.user, storage.SavedText{Language: "source", Content: content, Note: note})
	if err != nil {
		t.Fatalf("saving text %q: %v", content, err)
	}
	return text
}
