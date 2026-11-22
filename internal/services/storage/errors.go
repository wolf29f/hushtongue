package storage

import (
	"errors"
	"fmt"
)

// ErrSameLanguage is returned when linking two words of the same language.
var ErrSameLanguage = errors.New("words of the same language")

// ErrDifferentLanguages is returned when merging two words of different
// languages.
var ErrDifferentLanguages = errors.New("words of different languages")

// ErrSameWord is returned when merging a word into itself.
var ErrSameWord = errors.New("merging a word into itself")

// ErrNotFound is returned for an id that doesn't exist, or belongs to another
// user: both look the same to the caller.
var ErrNotFound = errors.New("not found")

// ErrConflict is returned when saving something would collide with what is
// stored. The errors of a given conflict wrap it.
var ErrConflict = errors.New("conflict")

// ErrNameTaken is returned when naming a user like another one.
var ErrNameTaken = fmt.Errorf("%w: name already taken", ErrConflict)

// WordExistsError is returned when saving a word would collide with
// ExistingID, a stored word of the same language, normalized form and kind.
type WordExistsError struct {
	ExistingID int
}

func (e *WordExistsError) Error() string {
	return fmt.Sprintf("word already exists with id %d", e.ExistingID)
}

func (e *WordExistsError) Unwrap() error {
	return ErrConflict
}
