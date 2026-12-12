// Package translate tells what the dictionary of the logged in user knows of
// a typed text, and suggests completions of the word being typed.
package translate

import (
	"context"
	"net/http"
	"strings"

	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage"
	"github.com/wolf29f/hushtongue/internal/services/suggester"
	"github.com/wolf29f/hushtongue/internal/services/tokens"
)

// Store is the storage of the dictionary the handlers need.
type Store interface {
	LookupRoots(ctx context.Context, userID int, language string, normalized []string) (map[string]storage.WordSheet, error)
}

// Suggester suggests completions of the word being typed.
type Suggester interface {
	Suggest(ctx context.Context, userID int, language, search string, limit int) ([]suggester.Suggestion, bool, error)
}

// Handlers serves the routes of the translation page.
type Handlers struct {
	store     Store
	suggester Suggester
}

// New creates the handlers on top of store and suggester.
func New(store Store, suggester Suggester) *Handlers {
	return &Handlers{store: store, suggester: suggester}
}

// Statuses of a token.
const (
	statusUnknown      = "unknown"      // no root of the language
	statusUntranslated = "untranslated" // a root without translation
	statusTranslated   = "translated"
)

type tokensRequest struct {
	Language string `json:"lang"`
	Text     string `json:"text"`
}

type tokenResponse struct {
	Space        string                `json:"space"`
	Text         string                `json:"text"`
	Symbol       bool                  `json:"symbol"`
	Status       string                `json:"status"`
	RootID       int                   `json:"root_id,omitzero"` // the root, when known
	Translations []translationResponse `json:"translations"`
}

type translationResponse struct {
	ID     int             `json:"id"`
	Word   wordRefResponse `json:"word"`
	Symbol bool            `json:"symbol"` // the word is a symbol, glued to the previous token
	Origin string          `json:"origin"`
	Note   string          `json:"note"`
}

type wordRefResponse struct {
	ID   int    `json:"id"`
	Text string `json:"text"`
}

// ReadTokens serves QUERY /api/tokens: the tokens of the text.
func (h *Handlers) ReadTokens(w http.ResponseWriter, r *http.Request) {
	var req tokensRequest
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
	sheets, err := h.store.LookupRoots(r.Context(), httpapi.User(r.Context()).ID, req.Language, normalized)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}

	response := make([]tokenResponse, len(split))
	for i, token := range split {
		sheet, known := sheets[normalized[i]]
		response[i] = tokenResponse{
			Space:        token.Space,
			Text:         token.Text,
			Symbol:       token.Symbol,
			Status:       statusUnknown,
			RootID:       sheet.Word.ID,
			Translations: make([]translationResponse, 0, len(sheet.Translations)),
		}
		switch {
		case len(sheet.Translations) > 0:
			response[i].Status = statusTranslated
		case known:
			response[i].Status = statusUntranslated
		}
		for _, translation := range sheet.Translations {
			response[i].Translations = append(response[i].Translations, translationResponse{
				ID:     translation.ID,
				Word:   wordRefResponse{ID: translation.Word.ID, Text: translation.Word.Text},
				Symbol: tokens.IsSymbol(translation.Word.Text),
				Origin: translation.Origin,
				Note:   translation.Note,
			})
		}
	}
	httpapi.WriteJSON(w, http.StatusOK, response)
}

// maxSuggestions is the number of completions suggested.
const maxSuggestions = 5

type suggestionResponse struct {
	Text  string   `json:"text"`
	Parts []string `json:"parts"`
}

type suggestionsResponse struct {
	Suggestions []suggestionResponse `json:"suggestions"`
	More        bool                 `json:"more"` // whether completions were left out
}

// Suggest serves GET /api/suggestions?lang=&search=: the completions of
// search, best first.
func (h *Handlers) Suggest(w http.ResponseWriter, r *http.Request) {
	language := r.URL.Query().Get("lang")
	if !validLanguage(w, language) {
		return
	}
	search := strings.TrimSpace(r.URL.Query().Get("search"))
	suggestions, more, err := h.suggester.Suggest(r.Context(), httpapi.User(r.Context()).ID, language, search, maxSuggestions)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}

	response := suggestionsResponse{Suggestions: make([]suggestionResponse, 0, len(suggestions)), More: more}
	for _, suggestion := range suggestions {
		response.Suggestions = append(response.Suggestions, suggestionResponse{Text: suggestion.Text, Parts: suggestion.Parts})
	}
	httpapi.WriteJSON(w, http.StatusOK, response)
}

func validLanguage(w http.ResponseWriter, language string) bool {
	if language != storage.LangSource && language != storage.LangCon {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidRequest, "Unknown language.")
		return false
	}
	return true
}
