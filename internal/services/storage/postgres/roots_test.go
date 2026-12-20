package postgres_test

import (
	"reflect"
	"slices"
	"testing"

	"github.com/wolf29f/hushtongue/internal/services/storage"
)

func TestLookupRoots(t *testing.T) {
	t.Run("returns the roots found, with their translations in insertion order", func(t *testing.T) {
		f := newFixture(t)
		mer := f.word(t, "source", "mer", "root")
		terre := f.word(t, "source", "terre", "root")
		f.word(t, "source", "anti", "prefix")
		ailo := f.word(t, "con", "ailo", "root")
		vora := f.word(t, "con", "vora", "root")
		merVora := f.translation(t, mer, vora, "generated")
		merAilo := f.translation(t, mer, ailo, "manual")

		got, err := f.store.LookupRoots(t.Context(), f.user, storage.LangSource, []string{"mer", "terre", "anti", "ciel", "mer"})
		if err != nil {
			t.Fatalf("LookupRoots() failed: %v", err)
		}
		if len(got) != 2 {
			t.Errorf("LookupRoots() = %v, want mer and terre only", got)
		}
		wantMer := []storage.Translation{
			{ID: merVora, Word: storage.WordRef{ID: vora, Text: "vora"}, Origin: "generated"},
			{ID: merAilo, Word: storage.WordRef{ID: ailo, Text: "ailo"}, Origin: "manual"},
		}
		if got["mer"].Word != (storage.WordRef{ID: mer, Text: "mer"}) || !slices.Equal(got["mer"].Translations, wantMer) {
			t.Errorf("mer = %+v, want word %d with %+v", got["mer"], mer, wantMer)
		}
		if got["terre"].Word.ID != terre || len(got["terre"].Translations) != 0 {
			t.Errorf("terre = %+v, want word %d without translation", got["terre"], terre)
		}
	})

	t.Run("reads the translations of con roots", func(t *testing.T) {
		f := newFixture(t)
		mer := f.word(t, "source", "mer", "root")
		f.translation(t, mer, f.word(t, "con", "ailo", "root"), "manual")

		got, err := f.store.LookupRoots(t.Context(), f.user, storage.LangCon, []string{"ailo"})
		if err != nil {
			t.Fatalf("LookupRoots() failed: %v", err)
		}
		if translations := got["ailo"].Translations; len(translations) != 1 || translations[0].Word.ID != mer {
			t.Errorf("ailo translations = %+v, want mer", translations)
		}
	})
}

func TestLookupPlayersRoots(t *testing.T) {
	ana := newFixture(t)
	exec(t, ana.pool, `INSERT INTO users (name, role) VALUES ('mj', 'gm')`)
	gm := ana
	if err := gm.pool.QueryRow(t.Context(), `SELECT id FROM users WHERE role = 'gm'`).Scan(&gm.user); err != nil {
		t.Fatalf("reading the GM: %v", err)
	}
	gm.word(t, "con", "kesh", "root")
	ailo := ana.word(t, "con", "ailo", "root")
	ana.translation(t, ana.word(t, "source", "mer", "root"), ailo, "manual")
	ana.translation(t, ana.word(t, "source", "océan", "root"), ailo, "manual")
	ana.word(t, "con", "vora", "root")
	ana.word(t, "con", "kesh", "suffix")
	ana.word(t, "source", "kesh", "root")
	bob := ana.otherUser(t)

	got, err := ana.store.LookupPlayersRoots(t.Context(), []string{"ailo", "vora", "kesh"})
	if err != nil {
		t.Fatalf("LookupPlayersRoots() failed: %v", err)
	}
	if len(got) != 2 {
		t.Fatalf("LookupPlayersRoots() = %+v, want ana and bob only", got)
	}
	if want := map[string][]string{"ailo": {"mer", "océan"}, "vora": {}}; got[0].Player.ID != ana.user || !reflect.DeepEqual(got[0].Translations, want) {
		t.Errorf("first player = %+v, want %d with %v", got[0], ana.user, want)
	}
	if got[1].Player.ID != bob.user || len(got[1].Translations) != 0 {
		t.Errorf("second player = %+v, want %d without roots", got[1], bob.user)
	}
}

func TestSuggestRoots(t *testing.T) {
	complete := func(t *testing.T, f fixture, search string, limit int) ([]string, bool) {
		t.Helper()
		words, more, err := f.store.SuggestRoots(t.Context(), f.user, storage.LangSource, search, limit)
		if err != nil {
			t.Fatalf("SuggestRoots(%q) failed: %v", search, err)
		}
		texts := make([]string, len(words))
		for i, word := range words {
			texts[i] = word.Text
		}
		return texts, more
	}

	t.Run("returns the close roots, the closest first", func(t *testing.T) {
		f := newFixture(t)
		for _, word := range []string{"montagne", "maison", "mer", "mare", "ciel"} {
			f.word(t, "source", word, "root")
		}
		f.word(t, "source", "mai", "prefix")

		got, more := complete(t, f, "mai", 5)

		if want := []string{"maison", "mare"}; !slices.Equal(got, want) || more {
			t.Errorf("SuggestRoots(mai) = %v, %v, want %v without more", got, more, want)
		}
	})

	t.Run("completes from the first letter, ignoring case and accents", func(t *testing.T) {
		f := newFixture(t)
		f.word(t, "source", "ile", "root")
		f.word(t, "source", "mer", "root")

		if got, _ := complete(t, f, "Î", 5); !slices.Equal(got, []string{"ile"}) {
			t.Errorf("SuggestRoots(Î) = %v, want ile", got)
		}
	})

	t.Run("ranks the equally close roots by length, then alphabetically, and caps them", func(t *testing.T) {
		f := newFixture(t)
		for _, word := range []string{"ma", "mai", "maison", "mal", "malle", "mare"} {
			f.word(t, "source", word, "root")
		}

		got, more := complete(t, f, "ma", 5)

		if want := []string{"ma", "mai", "mal", "mare", "malle"}; !slices.Equal(got, want) || !more {
			t.Errorf("SuggestRoots(ma, 5) = %v, %v, want %v and more", got, more, want)
		}
	})
}

func TestLeadingWords(t *testing.T) {
	f := newFixture(t)
	f.word(t, "source", "re", "prefix")
	f.word(t, "source", "r", "prefix")
	f.word(t, "source", "rem", "prefix")
	f.word(t, "source", "rema", "prefix")
	f.word(t, "source", "re", "root")
	f.word(t, "con", "re", "prefix")

	words, err := f.store.LeadingWords(t.Context(), f.user, storage.LangSource, storage.KindPrefix, "rema")
	if err != nil {
		t.Fatalf("LeadingWords() failed: %v", err)
	}
	texts := make([]string, len(words))
	for i, word := range words {
		texts[i] = word.Text
	}
	if want := []string{"r", "re", "rem"}; !slices.Equal(texts, want) {
		t.Errorf("LeadingWords(rema) = %v, want the shorter prefixes %v, the shortest first", texts, want)
	}
}

func TestCompleteWords(t *testing.T) {
	f := newFixture(t)
	for _, word := range []string{"lira", "li", "lo", "lie"} {
		f.word(t, "source", word, "suffix")
	}
	f.word(t, "source", "lin", "root")

	words, more, err := f.store.CompleteWords(t.Context(), f.user, storage.LangSource, storage.KindSuffix, "li", 2)
	if err != nil {
		t.Fatalf("CompleteWords() failed: %v", err)
	}
	texts := make([]string, len(words))
	for i, word := range words {
		texts[i] = word.Text
	}
	if want := []string{"li", "lie"}; !slices.Equal(texts, want) || !more {
		t.Errorf("CompleteWords(li, 2) = %v, %v, want %v and more", texts, more, want)
	}
}
