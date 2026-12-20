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

// Longest word, player name and text, in characters, that the users write.
const (
	MaxWordLength = 100
	MaxNameLength = 50
	MaxTextLength = 20000
)

// WordRef cites a word by its id and text.
type WordRef struct {
	ID   int
	Text string
}

// Word is a word of a dictionary, with its language, normalized form
// and kind.
type Word struct {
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
	Word   WordRef
	Origin string // manual or generated
	Note   string // private note of the user, empty without one
}

// WordSheet is a word with its translations.
type WordSheet struct {
	Word         WordRef
	Translations []Translation // insertion order
}

// SavedText is a typed text the user saved to come back to it, read again
// with the dictionary of the moment.
type SavedText struct {
	ID        int
	Language  string // source or con
	Content   string
	Note      string // private note of the user, empty without one
	CreatedAt time.Time
	UpdatedAt time.Time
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

// PlayerRoots tells which con roots a player has noted among looked up
// normalized forms, and how they translate them.
type PlayerRoots struct {
	Player       User
	Translations map[string][]string // the source words of each root, keyed by normalized form; a form without a root is missing
}

// Session is a logged in session of User, expiring in ExpiresIn.
type Session struct {
	User      User
	ExpiresIn time.Duration
}
