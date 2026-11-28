package storage

import "time"

// Word languages.
const (
	LangSource = "source"
	LangCon    = "con"
)

// Word kinds.
const (
	KindRoot   = "root"
	KindPrefix = "prefix"
	KindSuffix = "suffix"
)

// Word is a word, as listed in a dictionary.
type Word struct {
	ID   int
	Text string
}

// WordDetails is a word of a dictionary with its language, normalized form
// and kind.
type WordDetails struct {
	ID         int
	Language   string // source or con
	Text       string
	Normalized string // read-only normalized form of the word
	Kind       string
}

// TranslationPart is a part of a decomposed source word with its con
// translation. An ID is 0 when the word isn't stored yet.
type TranslationPart struct {
	Kind     string
	SourceID int
	Source   string
	ConID    int
	Con      string
}

// Translation origins.
const (
	OriginManual    = "manual"
	OriginGenerated = "generated"
)

// Translation is a translation link, seen from one of its two words: Word
// is the word on the other side.
type Translation struct {
	ID     int
	Word   Word
	Origin string // manual or generated
	Note   string // private note of the user, empty without one
}

// Entry is a root of a dictionary with its translation links.
type Entry struct {
	Word         Word
	Translations []Translation // insertion order
}

// ImportedWord is a word of an imported dictionary. ID only links it to the
// translations of the same import.
type ImportedWord struct {
	ID       int
	Language string // source or con
	Text     string
	Kind     string
}

// ImportedTranslation links two words of the same import by their IDs.
type ImportedTranslation struct {
	SourceID int
	ConID    int
	Origin   string // manual or generated
}

// ImportResult counts the words and translations an import added.
type ImportResult struct {
	Words        int
	Translations int
}

// User roles.
const (
	RoleGM     = "gm"
	RolePlayer = "player"
)

// User is the GM or a player.
type User struct {
	ID   int
	Name string
	Role string // gm or player
}

// Session is a logged in session of User, expiring in ExpiresIn.
type Session struct {
	User      User
	ExpiresIn time.Duration
}
