package storage

import (
	"strings"
	"unicode"

	"golang.org/x/text/cases"
	"golang.org/x/text/runes"
	"golang.org/x/text/transform"
	"golang.org/x/text/unicode/norm"
)

// variants maps the apostrophes and hyphens that Unicode doesn't bring back
// to the straight ones.
var variants = strings.NewReplacer(
	"’", "'", "‘", "'",
	"\u2010", "-", // NFKD brings the non-breaking hyphen back to this one
)

// Normalize folds the case of word, strips its diacritics and compatibility
// forms ("Éléphant" -> "elephant", "ﬁ" -> "fi"), and straightens its
// apostrophes and hyphens.
func Normalize(word string) string {
	t := transform.Chain(norm.NFKD, runes.Remove(runes.In(unicode.Mn)), norm.NFC, cases.Fold())
	folded, _, err := transform.String(t, word)
	if err != nil {
		folded = word
	}
	return variants.Replace(folded)
}
