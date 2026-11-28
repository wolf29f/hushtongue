package storage

import "testing"

func TestNormalize(t *testing.T) {
	tests := map[string]string{
		"Éléphant":       "elephant",
		"Straße":         "strasse",
		"ﬁl":             "fil",
		"aujourd’hui":    "aujourd'hui",
		"aujourd‘hui":    "aujourd'hui",
		"peut\u2011être": "peut-etre",
		"peut\u2010être": "peut-etre",
		"oui — non":      "oui — non",
		"mer\u00a0bleue": "mer bleue",
	}
	for word, want := range tests {
		if got := Normalize(word); got != want {
			t.Errorf("Normalize(%q) = %q, want %q", word, got, want)
		}
	}
}
