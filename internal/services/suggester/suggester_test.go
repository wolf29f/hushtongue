package suggester

import (
	"context"
	"slices"
	"strings"
	"testing"

	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// fakeStore holds the words of a single language, in insertion order; a root
// is close to a search when it contains it. It records the LeadingWords
// lookups, by kind and word.
type fakeStore struct {
	words   []storage.Word
	lookups []string
}

func (s *fakeStore) add(kind string, texts ...string) {
	for _, text := range texts {
		s.words = append(s.words, storage.Word{ID: len(s.words) + 1, Text: text, Normalized: text, Kind: kind})
	}
}

// SuggestRoots finds the roots starting with search, then the ones
// containing it.
func (s *fakeStore) SuggestRoots(_ context.Context, _ int, _, search string, limit int) ([]storage.Word, bool, error) {
	var starting, containing []storage.Word
	for _, word := range s.words {
		switch {
		case word.Kind != storage.KindRoot:
		case strings.HasPrefix(word.Normalized, search):
			starting = append(starting, word)
		case strings.Contains(word.Normalized, search):
			containing = append(containing, word)
		}
	}
	words := slices.Concat(starting, containing)
	if len(words) > limit {
		return words[:limit], true, nil
	}
	return words, false, nil
}

func (s *fakeStore) LeadingWords(_ context.Context, _ int, _, kind, normalized string) ([]storage.Word, error) {
	s.lookups = append(s.lookups, kind+" "+normalized)
	var words []storage.Word
	for _, word := range s.words {
		if word.Kind == kind && word.Normalized != normalized && strings.HasPrefix(normalized, word.Normalized) {
			words = append(words, word)
		}
	}
	return words, nil
}

func (s *fakeStore) CompleteWords(_ context.Context, _ int, _, kind, start string, limit int) ([]storage.WordRef, bool, error) {
	var words []storage.WordRef
	for _, word := range s.words {
		if word.Kind == kind && strings.HasPrefix(word.Normalized, start) {
			words = append(words, storage.WordRef{ID: word.ID, Text: word.Text})
		}
	}
	if len(words) > limit {
		return words[:limit], true, nil
	}
	return words, false, nil
}

func suggest(t *testing.T, store *fakeStore, search string, limit int) ([]string, bool) {
	t.Helper()
	suggestions, more, err := New(store).Suggest(t.Context(), 1, storage.LangSource, search, limit)
	if err != nil {
		t.Fatalf("Suggest(%q) failed: %v", search, err)
	}
	split := make([]string, len(suggestions))
	for i, suggestion := range suggestions {
		if suggestion.Text != strings.Join(suggestion.Parts, "") {
			t.Errorf("suggestion %q doesn't glue its parts %v", suggestion.Text, suggestion.Parts)
		}
		split[i] = strings.Join(suggestion.Parts, "·")
	}
	return split, more
}

func TestSuggest(t *testing.T) {
	t.Run("suggests the roots starting with the word, the compounds, then the other close roots", func(t *testing.T) {
		store := &fakeStore{}
		store.add(storage.KindRoot, "maison", "aremaz", "remarque", "mare", "amarre")
		store.add(storage.KindPrefix, "re")

		got, more := suggest(t, store, "Rema", 5)

		if want := []string{"remarque", "re·maison", "re·mare", "aremaz"}; !slices.Equal(got, want) || more {
			t.Errorf("Suggest(Rema) = %v, %v, want %v without more", got, more, want)
		}
	})

	t.Run("suggests the suffixes starting the rest after prefixes, a root and suffixes", func(t *testing.T) {
		store := &fakeStore{}
		store.add(storage.KindRoot, "kaso", "ka")
		store.add(storage.KindPrefix, "re")
		store.add(storage.KindSuffix, "li", "ra", "rano")

		got, _ := suggest(t, store, "rekasolir", 5)

		if want := []string{"re·kaso·li·ra", "re·kaso·li·rano"}; !slices.Equal(got, want) {
			t.Errorf("Suggest(rekasolir) = %v, want %v", got, want)
		}
	})

	t.Run("suggests each completion once, and tells the ones left out", func(t *testing.T) {
		store := &fakeStore{}
		store.add(storage.KindRoot, "remer", "mer", "merle")
		store.add(storage.KindPrefix, "re")

		if got, more := suggest(t, store, "reme", 5); !slices.Equal(got, []string{"remer", "re·merle"}) || more {
			t.Errorf("Suggest(reme, 5) = %v, %v, want remer and re·merle without more", got, more)
		}
		if got, more := suggest(t, store, "reme", 1); !slices.Equal(got, []string{"remer"}) || !more {
			t.Errorf("Suggest(reme, 1) = %v, %v, want remer and more", got, more)
		}
	})
	t.Run("looks each part of the word up once, whatever the splits reaching it", func(t *testing.T) {
		store := &fakeStore{}
		store.add(storage.KindRoot, "a", "aa")
		store.add(storage.KindPrefix, "a", "aa")
		store.add(storage.KindSuffix, "a", "aa")

		suggest(t, store, "aaaaaaaaaaaa", 5)

		if lookups := slices.Sorted(slices.Values(store.lookups)); len(slices.Compact(lookups)) != len(store.lookups) {
			t.Errorf("LeadingWords looked up the same words again: %v", store.lookups)
		}
	})
}
