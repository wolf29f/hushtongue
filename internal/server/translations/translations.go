// Package translations serves the translation links of the logged in user.
package translations

import (
	"context"
	"errors"
	"net/http"
	"strings"
	"unicode/utf8"

	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// Store is the storage of the translations the handlers need.
type Store interface {
	AddTranslation(ctx context.Context, userID, wordID, targetID int) error
	AddTranslationWord(ctx context.Context, userID, wordID int, text string) error
	SetTranslationNote(ctx context.Context, userID, id int, note string) error
	DeleteTranslation(ctx context.Context, userID, id int) error
}

// Handlers serves the translations routes.
type Handlers struct {
	store Store
}

// New creates the handlers on top of store.
func New(store Store) *Handlers {
	return &Handlers{store: store}
}

// addRequest names the other word by WordID, or by Text: a root, created
// when missing.
type addRequest struct {
	WordID int    `json:"word_id"`
	Text   string `json:"text"`
}

// Add serves POST /api/words/{id}/translations: it links the word to a word
// of the other language.
func (h *Handlers) Add(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	var req addRequest
	if !httpapi.ReadJSON(w, r, &req) {
		return
	}
	text := strings.TrimSpace(req.Text)
	if req.WordID == 0 && text == "" {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeWordRequired, "The word is required.")
		return
	}
	if utf8.RuneCountInString(text) > storage.MaxWordLength {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeWordTooLong, "The word is too long.")
		return
	}
	if req.WordID != 0 && text != "" {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidRequest, "Give either an existing word or the text of a word.")
		return
	}

	userID := httpapi.User(r.Context()).ID
	var err error
	if req.WordID != 0 {
		err = h.store.AddTranslation(r.Context(), userID, id, req.WordID)
	} else {
		err = h.store.AddTranslationWord(r.Context(), userID, id, text)
	}
	if err != nil {
		switch {
		case errors.Is(err, storage.ErrSameLanguage):
			httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidRequest, "A translation links two words of different languages.")
		default:
			httpapi.WriteServiceError(w, r, err)
		}
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type noteRequest struct {
	Note string `json:"note"`
}

// SetNote serves PUT /api/translations/{id}/note. An empty note removes it.
func (h *Handlers) SetNote(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	var req noteRequest
	if !httpapi.ReadJSON(w, r, &req) {
		return
	}
	if err := h.store.SetTranslationNote(r.Context(), httpapi.User(r.Context()).ID, id, strings.TrimSpace(req.Note)); err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// Delete serves DELETE /api/translations/{id}: it deletes the link, not its
// words.
func (h *Handlers) Delete(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	if err := h.store.DeleteTranslation(r.Context(), httpapi.User(r.Context()).ID, id); err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
