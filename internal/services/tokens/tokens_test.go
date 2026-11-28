package tokens

import (
	"slices"
	"testing"
)

func TestSplit(t *testing.T) {
	word := func(space, text string) Token { return Token{Space: space, Text: text} }
	symbol := func(space, text string) Token { return Token{Space: space, Text: text, Symbol: true} }

	tests := []struct {
		text string
		want []Token
	}{
		{"", nil},
		{"  \n", nil},
		{"tu viens?", []Token{word("", "tu"), word(" ", "viens"), symbol("", "?")}},
		{"  Bonjour,\n\tami !", []Token{word("  ", "Bonjour"), symbol("", ","), word("\n\t", "ami"), symbol(" ", "!")}},
		{"aujourd'hui peut-être mot_composé", []Token{word("", "aujourd'hui"), word(" ", "peut-être"), word(" ", "mot_composé")}},
		{"aujourd’hui aujourd‘hui peut\u2011être", []Token{word("", "aujourd’hui"), word(" ", "aujourd‘hui"), word(" ", "peut\u2011être")}},
		{"'mer' -terre- a--b", []Token{
			symbol("", "'"), word("", "mer"), symbol("", "'"),
			symbol(" ", "-"), word("", "terre"), symbol("", "-"),
			word(" ", "a"), symbol("", "-"), symbol("", "-"), word("", "b"),
		}},
		{"«Quoi?!…»", []Token{symbol("", "«"), word("", "Quoi"), symbol("", "?"), symbol("", "!"), symbol("", "…"), symbol("", "»")}},
		{"3e 1-2", []Token{word("", "3e"), word(" ", "1-2")}},
		{"ile\u0302", []Token{word("", "ile\u0302")}},
	}
	for _, tt := range tests {
		t.Run(tt.text, func(t *testing.T) {
			if got := Split(tt.text); !slices.Equal(got, tt.want) {
				t.Errorf("Split(%q) = %+v, want %+v", tt.text, got, tt.want)
			}
		})
	}
}

func TestIsSymbol(t *testing.T) {
	for text, want := range map[string]bool{"?": true, " … ": true, "?!": false, "mer": false, "": false} {
		if got := IsSymbol(text); got != want {
			t.Errorf("IsSymbol(%q) = %v, want %v", text, got, want)
		}
	}
}
