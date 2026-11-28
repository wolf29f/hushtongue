// Package tokens splits a typed text into words and symbols.
package tokens

import (
	"unicode"

	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// Token is a word or a symbol of a text.
type Token struct {
	Space  string // whitespace before the token in the text
	Text   string
	Symbol bool
}

// Split cuts text into words and one-rune symbols. A word keeps an
// apostrophe, a hyphen or an underscore between two letters or digits.
func Split(text string) []Token {
	runes := []rune(text)
	var tokens []Token
	spaceStart := 0
	for start := 0; start < len(runes); {
		if unicode.IsSpace(runes[start]) {
			start++
			continue
		}
		end := start + 1
		if inWord(runes[start]) {
			for end < len(runes) && (inWord(runes[end]) || joinsWords(runes, end)) {
				end++
			}
		}
		tokens = append(tokens, Token{
			Space:  string(runes[spaceStart:start]),
			Text:   string(runes[start:end]),
			Symbol: !inWord(runes[start]),
		})
		start, spaceStart = end, end
	}
	return tokens
}

// IsSymbol tells whether text is a single symbol, like "?".
func IsSymbol(text string) bool {
	split := Split(text)
	return len(split) == 1 && split[0].Symbol
}

func inWord(r rune) bool {
	return unicode.IsLetter(r) || unicode.IsDigit(r) || unicode.IsMark(r)
}

// joinsWords tells whether runes[i] is an apostrophe, a hyphen or an
// underscore, in any of their variants, followed by a letter or digit.
func joinsWords(runes []rune, i int) bool {
	switch storage.Normalize(string(runes[i])) {
	case "'", "-", "_":
		return i+1 < len(runes) && inWord(runes[i+1])
	}
	return false
}
