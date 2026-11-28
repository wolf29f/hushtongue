// Package translate tells what the dictionary of the logged in user knows of
// a typed text, and completes the word being typed.
package translate

import (
	"context"
	"net/http"
	"strings"

	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage"
	"github.com/wolf29f/hushtongue/internal/services/tokens"
)

// Store is the storage of the dictionary the handlers need.
type Store interface {
	LookupRoots(ctx context.Context, userID int, language string, normalized []string) (map[string]storage.Entry, error)
	CompleteRoots(ctx context.Context, userID int, language, prefix string, limit int) ([]storage.Word, bool, error)
}

// Handlers serves the translate routes.
type Handlers struct {
	store Store
}

// New creates the handlers on top of store.
func New(store Store) *Handlers {
	return &Handlers{store: store}
}

// Statuses of a token.
const (
	statusUnknown      = "unknown"      // no root of the language
	statusUntranslated = "untranslated" // a root without translation
	statusTranslated   = "translated"
)

type translateRequest struct {
	Language string `json:"lang"`
	Text     string `json:"text"`
}

type tokenResponse struct {
	Space        string                `json:"space"`
	Text         string                `json:"text"`
	Symbol       bool                  `json:"symbol"`
	Status       string                `json:"status"`
	WordID       int                   `json:"word_id,omitzero"` // the root, when known
	Translations []translationResponse `json:"translations"`
}

type translationResponse struct {
	ID     int            `json:"id"`
	Word   translatedWord `json:"word"`
	Symbol bool           `json:"symbol"` // the word is a symbol, glued to the previous token
	Note   string         `json:"note"`
}

type translatedWord struct {
	ID   int    `json:"id"`
	Text string `json:"text"`
}

// Translate serves QUERY /api/translate: the tokens of the text.
func (h *Handlers) Translate(w http.ResponseWriter, r *http.Request) {
	var req translateRequest
	if !httpapi.ReadJSON(w, r, &req) {
		return
	}
	if !validLanguage(w, req.Language) {
		return
	}

	split := tokens.Split(req.Text)
	normalized := make([]string, len(split))
	for i, token := range split {
		normalized[i] = storage.Normalize(token.Text)
	}
	entries, err := h.store.LookupRoots(r.Context(), httpapi.User(r.Context()).ID, req.Language, normalized)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}

	response := make([]tokenResponse, len(split))
	for i, token := range split {
		entry, known := entries[normalized[i]]
		response[i] = tokenResponse{
			Space:        token.Space,
			Text:         token.Text,
			Symbol:       token.Symbol,
			Status:       statusUnknown,
			WordID:       entry.Word.ID,
			Translations: make([]translationResponse, 0, len(entry.Translations)),
		}
		switch {
		case len(entry.Translations) > 0:
			response[i].Status = statusTranslated
		case known:
			response[i].Status = statusUntranslated
		}
		for _, translation := range entry.Translations {
			response[i].Translations = append(response[i].Translations, translationResponse{
				ID:     translation.ID,
				Word:   translatedWord{ID: translation.Word.ID, Text: translation.Word.Text},
				Symbol: tokens.IsSymbol(translation.Word.Text),
				Note:   translation.Note,
			})
		}
	}
	httpapi.WriteJSON(w, http.StatusOK, response)
}

// maxSuggestions is the number of roots a completion returns.
const maxSuggestions = 5

type suggestionResponse struct {
	ID   int    `json:"id"`
	Text string `json:"text"`
}

type completeResponse struct {
	Words []suggestionResponse `json:"words"`
	More  bool                 `json:"more"` // whether roots were left out
}

// Complete serves GET /api/complete?lang=&search=: the roots closest to search.
func (h *Handlers) Complete(w http.ResponseWriter, r *http.Request) {
	language := r.URL.Query().Get("lang")
	if !validLanguage(w, language) {
		return
	}
	search := strings.TrimSpace(r.URL.Query().Get("search"))
	words, more, err := h.store.CompleteRoots(r.Context(), httpapi.User(r.Context()).ID, language, search, maxSuggestions)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}

	response := completeResponse{Words: make([]suggestionResponse, 0, len(words)), More: more}
	for _, word := range words {
		response.Words = append(response.Words, suggestionResponse{ID: word.ID, Text: word.Text})
	}
	httpapi.WriteJSON(w, http.StatusOK, response)
}

func validLanguage(w http.ResponseWriter, language string) bool {
	if language != storage.LangSource && language != storage.LangCon {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidRequest, "Langue inconnue.")
		return false
	}
	return true
}
