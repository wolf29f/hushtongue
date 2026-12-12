// Package words serves the dictionary of the logged in user.
package words

import (
	"context"
	"errors"
	"math"
	"net/http"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage"
	"github.com/wolf29f/hushtongue/internal/services/tokens"
)

// Store is the storage of the words the handlers need.
type Store interface {
	ListWords(ctx context.Context, userID int, language, search string, limit, offset int) ([]storage.Word, int, error)
	AddWord(ctx context.Context, userID int, language, text string) (storage.Word, error)
	Word(ctx context.Context, userID, id int) (storage.Word, error)
	SaveWord(ctx context.Context, userID int, word storage.Word) (storage.Word, error)
	MergeWords(ctx context.Context, userID, fromID, intoID int) error
	DeleteWord(ctx context.Context, userID, id int) error
	ChangeWordKind(ctx context.Context, userID, id int, kind string) (storage.Word, error)
	ListTranslations(ctx context.Context, userID, wordID int) ([]storage.Translation, error)
}

// Handlers serves the words routes.
type Handlers struct {
	store Store
}

// New creates the handlers on top of store.
func New(store Store) *Handlers {
	return &Handlers{store: store}
}

type wordResponse struct {
	ID       int    `json:"id"`
	Language string `json:"lang"`
	Text     string `json:"text"`
	Kind     string `json:"kind"`
}

func newWordResponse(word storage.Word) wordResponse {
	return wordResponse{ID: word.ID, Language: word.Language, Text: word.Text, Kind: word.Kind}
}

// pageSize is the number of words of a page of the list.
const pageSize = 50

// maxPage keeps the offset of a page, (page-1)*pageSize, from overflowing.
const maxPage = math.MaxInt / pageSize

type listResponse struct {
	Words []wordResponse `json:"words"`
	Total int            `json:"total"` // words found, on every page
	Pages int            `json:"pages"`
}

// List serves GET /api/words?lang=&search=&page=: a page of the words of
// lang in alphabetical order, filtered by search, ignoring case and diacritics.
func (h *Handlers) List(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	language := query.Get("lang")
	if !validLanguage(w, language) {
		return
	}
	page := 1
	if query.Has("page") {
		var err error
		if page, err = strconv.Atoi(query.Get("page")); err != nil || page < 1 || page > maxPage {
			httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidRequest, "Invalid page.")
			return
		}
	}
	search := strings.TrimSpace(query.Get("search"))
	words, total, err := h.store.ListWords(r.Context(), httpapi.User(r.Context()).ID, language, search, pageSize, (page-1)*pageSize)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}

	response := listResponse{Words: make([]wordResponse, 0, len(words)), Total: total, Pages: max(1, (total+pageSize-1)/pageSize)}
	for _, word := range words {
		response.Words = append(response.Words, newWordResponse(word))
	}
	httpapi.WriteJSON(w, http.StatusOK, response)
}

type addRequest struct {
	Language string `json:"lang"`
	Text     string `json:"text"`
}

// Add serves POST /api/words: it adds a root.
func (h *Handlers) Add(w http.ResponseWriter, r *http.Request) {
	var req addRequest
	if !httpapi.ReadJSON(w, r, &req) {
		return
	}
	if !validLanguage(w, req.Language) {
		return
	}
	text, ok := requiredText(w, req.Text)
	if !ok {
		return
	}

	word, err := h.store.AddWord(r.Context(), httpapi.User(r.Context()).ID, req.Language, text)
	if err != nil {
		if exists, ok := errors.AsType[*storage.WordExistsError](err); ok {
			writeWordExists(w, exists.ExistingID)
			return
		}
		httpapi.WriteServiceError(w, r, err)
		return
	}
	httpapi.WriteJSON(w, http.StatusCreated, newWordResponse(word))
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

type wordSheetResponse struct {
	ID           int                   `json:"id"`
	Language     string                `json:"lang"`
	Text         string                `json:"text"`
	Kind         string                `json:"kind"`
	Translations []translationResponse `json:"translations"`
}

// Get serves GET /api/words/{id}: the word with its translations.
func (h *Handlers) Get(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	userID := httpapi.User(r.Context()).ID
	word, err := h.store.Word(r.Context(), userID, id)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	translations, err := h.store.ListTranslations(r.Context(), userID, id)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}

	response := wordSheetResponse{
		ID:           word.ID,
		Language:     word.Language,
		Text:         word.Text,
		Kind:         word.Kind,
		Translations: make([]translationResponse, 0, len(translations)),
	}
	for _, translation := range translations {
		response.Translations = append(response.Translations, translationResponse{
			ID:     translation.ID,
			Word:   wordRefResponse{ID: translation.Word.ID, Text: translation.Word.Text},
			Symbol: tokens.IsSymbol(translation.Word.Text),
			Origin: translation.Origin,
			Note:   translation.Note,
		})
	}
	httpapi.WriteJSON(w, http.StatusOK, response)
}

type renameRequest struct {
	Text string `json:"text"`
}

// Rename serves PUT /api/words/{id}/text.
func (h *Handlers) Rename(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	var req renameRequest
	if !httpapi.ReadJSON(w, r, &req) {
		return
	}
	text, ok := requiredText(w, req.Text)
	if !ok {
		return
	}

	userID := httpapi.User(r.Context()).ID
	word, err := h.store.Word(r.Context(), userID, id)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	word.Text = text
	word, err = h.store.SaveWord(r.Context(), userID, word)
	if err != nil {
		if exists, ok := errors.AsType[*storage.WordExistsError](err); ok {
			writeWordExists(w, exists.ExistingID)
			return
		}
		httpapi.WriteServiceError(w, r, err)
		return
	}
	httpapi.WriteJSON(w, http.StatusOK, newWordResponse(word))
}

type mergeRequest struct {
	Into int `json:"into"`
}

// Merge serves POST /api/words/{id}/merge: it moves the word's translations
// to the word into, then deletes it.
func (h *Handlers) Merge(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	var req mergeRequest
	if !httpapi.ReadJSON(w, r, &req) {
		return
	}
	if err := h.store.MergeWords(r.Context(), httpapi.User(r.Context()).ID, id, req.Into); err != nil {
		switch {
		case errors.Is(err, storage.ErrSameWord):
			httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidRequest, "A word can't be merged with itself.")
		case errors.Is(err, storage.ErrDifferentLanguages):
			httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidRequest, "Only two words of the same language can be merged.")
		default:
			httpapi.WriteServiceError(w, r, err)
		}
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// Delete serves DELETE /api/words/{id}: it deletes the word and its
// translations.
func (h *Handlers) Delete(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	if err := h.store.DeleteWord(r.Context(), httpapi.User(r.Context()).ID, id); err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type kindRequest struct {
	Kind string `json:"kind"`
}

// ChangeKind serves PUT /api/words/{id}/kind: it sets the kind and deletes
// the word's translations.
func (h *Handlers) ChangeKind(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	var req kindRequest
	if !httpapi.ReadJSON(w, r, &req) {
		return
	}
	if req.Kind != storage.KindRoot && req.Kind != storage.KindPrefix && req.Kind != storage.KindSuffix {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidRequest, "Unknown word kind.")
		return
	}

	word, err := h.store.ChangeWordKind(r.Context(), httpapi.User(r.Context()).ID, id, req.Kind)
	if err != nil {
		if exists, ok := errors.AsType[*storage.WordExistsError](err); ok {
			writeWordExists(w, exists.ExistingID)
			return
		}
		httpapi.WriteServiceError(w, r, err)
		return
	}
	httpapi.WriteJSON(w, http.StatusOK, newWordResponse(word))
}

// writeWordExists answers with a 409 naming the existing word, for the front
// to offer a merge.
func writeWordExists(w http.ResponseWriter, existingID int) {
	httpapi.WriteJSON(w, http.StatusConflict, httpapi.Error{
		Code:    httpapi.CodeAlreadyExists,
		Message: "This word already exists.",
		Details: map[string]any{"existing_id": existingID},
	})
}

// validLanguage answers with a 400 and returns false unless language is
// source or con.
func validLanguage(w http.ResponseWriter, language string) bool {
	if language != storage.LangSource && language != storage.LangCon {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidRequest, "Unknown language.")
		return false
	}
	return true
}

// requiredText returns text trimmed. It answers with a 400 and returns false
// when it is empty or too long.
func requiredText(w http.ResponseWriter, text string) (string, bool) {
	text = strings.TrimSpace(text)
	if text == "" {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeWordRequired, "The word is required.")
		return "", false
	}
	if utf8.RuneCountInString(text) > storage.MaxWordLength {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeWordTooLong, "The word is too long.")
		return "", false
	}
	return text, true
}
