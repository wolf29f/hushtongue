// Package suggester suggests completions of the word being typed: the roots
// starting with it, then the compounds of known affixes and roots, then the
// other close roots.
package suggester

import (
	"context"
	"slices"
	"strings"

	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// Suggestion completes the word being typed with the texts of its words,
// glued together in Text.
type Suggestion struct {
	Text  string
	Parts []string
}

// Store is the storage of the dictionary the service needs.
type Store interface {
	SuggestRoots(ctx context.Context, userID int, language, search string, limit int) ([]storage.Word, bool, error)
	LeadingWords(ctx context.Context, userID int, language, kind, normalized string) ([]storage.Word, error)
	CompleteWords(ctx context.Context, userID int, language, kind, start string, limit int) ([]storage.WordRef, bool, error)
}

// Service suggests completions.
type Service struct {
	store Store
}

// New creates a suggestion service on top of store.
func New(store Store) *Service {
	return &Service{store: store}
}

// remainder is what is left of the typed word once known words are stripped
// from its start: their texts, and where the rest starts in the normalized
// word.
type remainder struct {
	parts []string
	start int
}

// Suggest returns up to limit completions of search, the start of a word of
// language, best first, and whether more were left out: the roots starting
// with search, then the roots starting the rest after known prefixes, then the
// known suffixes starting the rest after known prefixes, a known root and
// known suffixes, then the other close roots.
func (s *Service) Suggest(ctx context.Context, userID int, language, search string, limit int) ([]Suggestion, bool, error) {
	normalized := storage.Normalize(search)
	if normalized == "" {
		return nil, false, nil
	}
	list := suggestionList{limit: limit, seen: make(map[string]bool)}

	roots, more, err := s.store.SuggestRoots(ctx, userID, language, normalized, list.room())
	if err != nil {
		return nil, false, err
	}
	list.more = more
	// A close root not starting with search comes after the compounds, which
	// match what is typed exactly
	var others []storage.Word
	for _, root := range roots {
		if strings.HasPrefix(root.Normalized, normalized) {
			list.add([]string{root.Text})
		} else {
			others = append(others, root)
		}
	}

	// The word without prefixes first, then by number of prefixes stripped
	prefixed := []remainder{{}}
	prefixedStarts := map[int]bool{0: true}
	for i := 0; i < len(prefixed) && !list.full(); i++ {
		next, err := s.strip(ctx, userID, language, storage.KindPrefix, normalized, prefixed[i], prefixedStarts)
		if err != nil {
			return nil, false, err
		}
		prefixed = append(prefixed, next...)
	}

	for _, rest := range prefixed[1:] {
		if list.full() {
			break
		}
		roots, more, err := s.store.CompleteWords(ctx, userID, language, storage.KindRoot, normalized[rest.start:], list.room())
		if err != nil {
			return nil, false, err
		}
		list.more = list.more || more
		for _, root := range roots {
			list.add(slices.Concat(rest.parts, []string{root.Text}))
		}
	}

	var rooted []remainder
	rootedStarts := make(map[int]bool)
	for _, rest := range prefixed {
		if list.full() {
			break
		}
		next, err := s.strip(ctx, userID, language, storage.KindRoot, normalized, rest, rootedStarts)
		if err != nil {
			return nil, false, err
		}
		rooted = append(rooted, next...)
	}
	// After the root alone first, then by number of suffixes stripped
	for i := 0; i < len(rooted) && !list.full(); i++ {
		rest := rooted[i]
		suffixes, more, err := s.store.CompleteWords(ctx, userID, language, storage.KindSuffix, normalized[rest.start:], list.room())
		if err != nil {
			return nil, false, err
		}
		list.more = list.more || more
		for _, suffix := range suffixes {
			list.add(slices.Concat(rest.parts, []string{suffix.Text}))
		}
		if list.full() {
			break
		}
		next, err := s.strip(ctx, userID, language, storage.KindSuffix, normalized, rest, rootedStarts)
		if err != nil {
			return nil, false, err
		}
		rooted = append(rooted, next...)
	}

	for _, root := range others {
		list.add([]string{root.Text})
	}

	if list.full() {
		return list.suggestions[:limit], true, nil
	}
	return list.suggestions, list.more, nil
}

// strip returns what is left of the normalized word after rest, once each
// known word of kind starting it is stripped, leaving at least a character.
// A start already in reached is left out, as another split got there first
// and would give the same completions; the new starts are added to reached.
func (s *Service) strip(ctx context.Context, userID int, language, kind, normalized string, rest remainder, reached map[int]bool) ([]remainder, error) {
	words, err := s.store.LeadingWords(ctx, userID, language, kind, normalized[rest.start:])
	if err != nil {
		return nil, err
	}
	var remainders []remainder
	for _, word := range words {
		start := rest.start + len(word.Normalized)
		if reached[start] {
			continue
		}
		reached[start] = true
		remainders = append(remainders, remainder{
			parts: slices.Concat(rest.parts, []string{word.Text}),
			start: start,
		})
	}
	return remainders, nil
}

// suggestionList gathers the suggestions, one more than the limit to know
// whether some are left out, each completion once.
type suggestionList struct {
	limit       int
	suggestions []Suggestion
	seen        map[string]bool // by normalized completion
	more        bool
}

func (l *suggestionList) add(parts []string) {
	text := strings.Join(parts, "")
	if normalized := storage.Normalize(text); !l.seen[normalized] {
		l.seen[normalized] = true
		l.suggestions = append(l.suggestions, Suggestion{Text: text, Parts: parts})
	}
}

func (l *suggestionList) full() bool {
	return len(l.suggestions) > l.limit
}

// room is the number of suggestions still to gather.
func (l *suggestionList) room() int {
	return l.limit + 1 - len(l.suggestions)
}
