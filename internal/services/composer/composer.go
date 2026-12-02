// Package composer proposes translations of a source word, composed from its
// decompositions into known affixes and a root: the existing translations of
// each part, or a generated word for the parts without one.
package composer

import (
	"cmp"
	"context"
	"errors"
	"math"
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/wolf29f/hushtongue/internal/services/generator"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// minRootLength is the minimum length, in characters, of a root left once
// the affixes are stripped.
const minRootLength = 2

// ErrNotSourceWord is returned when proposing translations of a con word.
var ErrNotSourceWord = errors.New("not a source word")

// ErrStaleProposal is returned when applying a proposal that is no longer
// proposed, the dictionary having changed since.
var ErrStaleProposal = errors.New("stale proposal")

// Proposal is a way to translate a source word: its parts, in the order
// prefixes, root, suffixes.
type Proposal struct {
	Parts []storage.TranslationPart
	// Homonyms lists the source words already translated by the con root
	// the parts concatenate to, which applying the proposal would share.
	Homonyms []string
}

// rank orders the proposals: complete existing translations first, pure
// generation last, the others by number of known parts.
func (p Proposal) rank() int {
	if len(p.Parts) == 1 {
		if p.Parts[0].ConID != 0 {
			return math.MaxInt
		}
		return math.MinInt
	}
	count := 0
	for _, part := range p.Parts {
		if part.ConID != 0 {
			count++
		}
	}
	return count
}

// Store is the storage of the dictionary the service needs.
type Store interface {
	Word(ctx context.Context, userID, id int) (storage.Word, error)
	ListAllWords(ctx context.Context, userID int, language string) ([]storage.Word, error)
	ListTranslations(ctx context.Context, userID, wordID int) ([]storage.Translation, error)
	SaveGeneratedTranslation(ctx context.Context, userID, wordID int, parts []storage.TranslationPart) error
}

// Service builds and applies translation proposals.
type Service struct {
	store Store
}

// New creates a translation service on top of store.
func New(store Store) *Service {
	return &Service{store: store}
}

// Propose lists the ways to translate the source word wordID, best first.
// Roots are decomposed into known affixes and a root, affixes are not.
func (s *Service) Propose(ctx context.Context, userID, wordID int) ([]Proposal, error) {
	word, err := s.store.Word(ctx, userID, wordID)
	if err != nil {
		return nil, err
	}
	if word.Language != storage.LangSource {
		return nil, ErrNotSourceWord
	}
	sources, err := s.store.ListAllWords(ctx, userID, storage.LangSource)
	if err != nil {
		return nil, err
	}
	cons, err := s.store.ListAllWords(ctx, userID, storage.LangCon)
	if err != nil {
		return nil, err
	}

	b := builder{
		store:     s.store,
		userID:    userID,
		roots:     make(map[string]storage.Word),
		conRoots:  make(map[string]storage.Word),
		taken:     make(map[string]map[string]bool),
		generated: make(map[string]string),
	}
	for _, source := range sources {
		switch source.Kind {
		case storage.KindPrefix:
			b.prefixes = append(b.prefixes, source)
		case storage.KindSuffix:
			b.suffixes = append(b.suffixes, source)
		default:
			b.roots[source.Normalized] = source
		}
	}
	for _, con := range cons {
		b.take(con.Kind, con.Normalized)
		if con.Kind == storage.KindRoot {
			b.conRoots[con.Normalized] = con
		}
	}

	decompositions := [][]sourcePart{{known(word)}}
	if word.Kind == storage.KindRoot {
		decompositions = b.decompose(word)
	}

	var proposals []Proposal
	for _, decomposition := range decompositions {
		translated, err := b.translate(ctx, decomposition)
		if err != nil {
			return nil, err
		}
		proposals = append(proposals, translated...)
	}

	homonyms := make(map[string][]string)
	for i, proposal := range proposals {
		if len(proposal.Parts) < 2 {
			continue
		}
		var concatenated strings.Builder
		for _, part := range proposal.Parts {
			concatenated.WriteString(part.Con)
		}
		normalized := storage.Normalize(concatenated.String())
		if _, ok := homonyms[normalized]; !ok {
			if homonyms[normalized], err = b.homonyms(ctx, word.ID, normalized); err != nil {
				return nil, err
			}
		}
		proposals[i].Homonyms = homonyms[normalized]
	}

	slices.SortStableFunc(proposals, func(first, second Proposal) int {
		return cmp.Compare(second.rank(), first.rank())
	})
	return proposals, nil
}

// Apply stores the parts of a proposal as a translation of the source word
// wordID. They must be those of one of the current proposals: generation
// being deterministic, the parts sent back by a client are checked this way.
func (s *Service) Apply(ctx context.Context, userID, wordID int, parts []storage.TranslationPart) error {
	proposals, err := s.Propose(ctx, userID, wordID)
	if err != nil {
		return err
	}
	if !slices.ContainsFunc(proposals, func(proposal Proposal) bool { return slices.Equal(proposal.Parts, parts) }) {
		return ErrStaleProposal
	}
	return s.store.SaveGeneratedTranslation(ctx, userID, wordID, parts)
}

// sourcePart is a part of the source word, with the normalized form its
// translation is generated from.
type sourcePart struct {
	part       storage.TranslationPart
	normalized string
}

func known(word storage.Word) sourcePart {
	return sourcePart{
		part: storage.TranslationPart{
			Kind:     word.Kind,
			SourceID: word.ID,
			Source:   word.Text,
		},
		normalized: word.Normalized,
	}
}

type builder struct {
	store  Store
	userID int

	prefixes []storage.Word
	suffixes []storage.Word
	roots    map[string]storage.Word // by normalized form
	conRoots map[string]storage.Word // by normalized form

	// taken holds the normalized con words, by kind, generated ones included
	taken map[string]map[string]bool
	// generated holds the con words generated by kind and normalized source
	generated map[string]string
}

func (b *builder) take(kind, con string) {
	if b.taken[kind] == nil {
		b.taken[kind] = make(map[string]bool)
	}
	b.taken[kind][con] = true
}

// homonyms returns the source words translated by the con root normalized,
// none when it already translates wordID.
func (b *builder) homonyms(ctx context.Context, wordID int, normalized string) ([]string, error) {
	root, ok := b.conRoots[normalized]
	if !ok {
		return nil, nil
	}
	translations, err := b.store.ListTranslations(ctx, b.userID, root.ID)
	if err != nil {
		return nil, err
	}

	sources := make([]string, 0, len(translations))
	for _, translation := range translations {
		if translation.Word.ID == wordID {
			return nil, nil
		}
		sources = append(sources, translation.Word.Text)
	}
	return sources, nil
}

// decompose lists every decomposition of the word into known prefixes, a root
// and known suffixes, the whole word as root included.
func (b *builder) decompose(word storage.Word) [][]sourcePart {
	normalized := word.Normalized
	var decompositions [][]sourcePart

	var stripSuffixes func(start, end int, prefixes, suffixes []sourcePart)
	stripSuffixes = func(start, end int, prefixes, suffixes []sourcePart) {
		decompositions = append(decompositions, slices.Concat(prefixes, []sourcePart{b.root(word, start, end)}, suffixes))
		for _, suffix := range b.suffixes {
			rest := normalized[start:end]
			if suffix.Normalized == "" || !strings.HasSuffix(rest, suffix.Normalized) {
				continue
			}
			if utf8.RuneCountInString(rest)-utf8.RuneCountInString(suffix.Normalized) < minRootLength {
				continue
			}
			stripSuffixes(start, end-len(suffix.Normalized), prefixes, slices.Concat([]sourcePart{known(suffix)}, suffixes))
		}
	}

	var stripPrefixes func(start int, prefixes []sourcePart)
	stripPrefixes = func(start int, prefixes []sourcePart) {
		stripSuffixes(start, len(normalized), prefixes, nil)
		for _, prefix := range b.prefixes {
			rest := normalized[start:]
			if prefix.Normalized == "" || !strings.HasPrefix(rest, prefix.Normalized) {
				continue
			}
			if utf8.RuneCountInString(rest)-utf8.RuneCountInString(prefix.Normalized) < minRootLength {
				continue
			}
			stripPrefixes(start+len(prefix.Normalized), slices.Concat(prefixes, []sourcePart{known(prefix)}))
		}
	}

	stripPrefixes(0, nil)
	return decompositions
}

// root returns the root at bytes [start:end) of the word's normalized form.
// An unknown root keeps the word's text, affixes stripped.
func (b *builder) root(word storage.Word, start, end int) sourcePart {
	normalized := word.Normalized[start:end]
	if root, ok := b.roots[normalized]; ok {
		return known(root)
	}

	text := normalized
	runes := []rune(word.Text)
	if len(runes) == utf8.RuneCountInString(word.Normalized) {
		from := utf8.RuneCountInString(word.Normalized[:start])
		to := utf8.RuneCountInString(word.Normalized[:end])
		text = string(runes[from:to])
	}

	return sourcePart{
		part:       storage.TranslationPart{Kind: storage.KindRoot, Source: text},
		normalized: normalized,
	}
}

// translate returns a proposal per combination of the parts' translations.
func (b *builder) translate(ctx context.Context, parts []sourcePart) ([]Proposal, error) {
	proposals := []Proposal{{}}
	for _, part := range parts {
		options, err := b.options(ctx, part)
		if err != nil {
			return nil, err
		}

		next := make([]Proposal, 0, len(proposals)*len(options))
		for _, proposal := range proposals {
			for _, option := range options {
				next = append(next, Proposal{Parts: slices.Concat(proposal.Parts, []storage.TranslationPart{option})})
			}
		}
		proposals = next
	}
	return proposals, nil
}

// options returns the part's existing translations, or a generated one.
func (b *builder) options(ctx context.Context, source sourcePart) ([]storage.TranslationPart, error) {
	if source.part.SourceID != 0 {
		translations, err := b.store.ListTranslations(ctx, b.userID, source.part.SourceID)
		if err != nil {
			return nil, err
		}
		if len(translations) > 0 {
			options := make([]storage.TranslationPart, len(translations))
			for i, translation := range translations {
				options[i] = source.part
				options[i].ConID = translation.Word.ID
				options[i].Con = translation.Word.Text
			}
			return options, nil
		}
	}

	part := source.part
	con, err := b.generate(source.normalized, part.Kind)
	if err != nil {
		return nil, err
	}
	part.Con = con
	return []storage.TranslationPart{part}, nil
}

// generate returns the con word generated for the normalized source, always
// the same one for a given source, and never one taken by another word.
func (b *builder) generate(normalized, kind string) (string, error) {
	key := kind + "/" + normalized
	if con, ok := b.generated[key]; ok {
		return con, nil
	}

	con, err := generator.Generate(normalized, generatorKind(kind), func(word string) bool {
		return b.taken[kind][word]
	})
	if err != nil {
		return "", err
	}
	b.take(kind, con)
	b.generated[key] = con
	return con, nil
}

func generatorKind(kind string) generator.Kind {
	switch kind {
	case storage.KindPrefix:
		return generator.KindPrefix
	case storage.KindSuffix:
		return generator.KindSuffix
	default:
		return generator.KindRoot
	}
}
