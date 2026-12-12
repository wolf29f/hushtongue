// Package texts serves the saved texts of the logged in user.
package texts

import (
	"context"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// Store is the storage of the saved texts the handlers need.
type Store interface {
	ListSavedTexts(ctx context.Context, userID int, search string) ([]storage.SavedText, error)
	SavedText(ctx context.Context, userID, id int) (storage.SavedText, error)
	AddSavedText(ctx context.Context, userID int, text storage.SavedText) (storage.SavedText, error)
	UpdateSavedText(ctx context.Context, userID int, text storage.SavedText) (storage.SavedText, error)
	DeleteSavedText(ctx context.Context, userID, id int) error
}

// Handlers serves the texts routes.
type Handlers struct {
	store Store
}

// New creates the handlers on top of store.
func New(store Store) *Handlers {
	return &Handlers{store: store}
}

// textRequest is a whole saved text, as added or replaced.
type textRequest struct {
	Language string `json:"lang"`
	Content  string `json:"content"`
	Note     string `json:"note"`
}

type textResponse struct {
	ID        int       `json:"id"`
	Language  string    `json:"lang"`
	Content   string    `json:"content"`
	Note      string    `json:"note"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func newTextResponse(text storage.SavedText) textResponse {
	return textResponse{
		ID:        text.ID,
		Language:  text.Language,
		Content:   text.Content,
		Note:      text.Note,
		CreatedAt: text.CreatedAt,
		UpdatedAt: text.UpdatedAt,
	}
}

type listResponse struct {
	Texts []textResponse `json:"texts"`
}

// List serves GET /api/texts?search=: the saved texts whose content or note
// contains search, ignoring case and diacritics, the most recently saved
// first.
func (h *Handlers) List(w http.ResponseWriter, r *http.Request) {
	search := strings.TrimSpace(r.URL.Query().Get("search"))
	texts, err := h.store.ListSavedTexts(r.Context(), httpapi.User(r.Context()).ID, search)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	response := listResponse{Texts: make([]textResponse, 0, len(texts))}
	for _, text := range texts {
		response.Texts = append(response.Texts, newTextResponse(text))
	}
	httpapi.WriteJSON(w, http.StatusOK, response)
}

// Add serves POST /api/texts: it saves a new text.
func (h *Handlers) Add(w http.ResponseWriter, r *http.Request) {
	text, ok := readText(w, r)
	if !ok {
		return
	}
	added, err := h.store.AddSavedText(r.Context(), httpapi.User(r.Context()).ID, text)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	httpapi.WriteJSON(w, http.StatusCreated, newTextResponse(added))
}

// Get serves GET /api/texts/{id}.
func (h *Handlers) Get(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	text, err := h.store.SavedText(r.Context(), httpapi.User(r.Context()).ID, id)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	httpapi.WriteJSON(w, http.StatusOK, newTextResponse(text))
}

// Update serves PUT /api/texts/{id}: it replaces the whole text, an empty
// note removing it.
func (h *Handlers) Update(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	text, ok := readText(w, r)
	if !ok {
		return
	}
	text.ID = id
	updated, err := h.store.UpdateSavedText(r.Context(), httpapi.User(r.Context()).ID, text)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	httpapi.WriteJSON(w, http.StatusOK, newTextResponse(updated))
}

// Delete serves DELETE /api/texts/{id}.
func (h *Handlers) Delete(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	if err := h.store.DeleteSavedText(r.Context(), httpapi.User(r.Context()).ID, id); err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

// readText reads a whole text from the request. It answers with a 400 and
// returns false when its language is unknown, its content empty, or its
// content or note too long.
func readText(w http.ResponseWriter, r *http.Request) (storage.SavedText, bool) {
	var req textRequest
	if !httpapi.ReadJSON(w, r, &req) {
		return storage.SavedText{}, false
	}
	if req.Language != storage.LangSource && req.Language != storage.LangCon {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidRequest, "Unknown language.")
		return storage.SavedText{}, false
	}
	if strings.TrimSpace(req.Content) == "" {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidRequest, "The text is empty.")
		return storage.SavedText{}, false
	}
	note := strings.TrimSpace(req.Note)
	if utf8.RuneCountInString(req.Content) > storage.MaxTextLength || utf8.RuneCountInString(note) > storage.MaxTextLength {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeTextTooLong, "The text is too long.")
		return storage.SavedText{}, false
	}
	return storage.SavedText{Language: req.Language, Content: req.Content, Note: note}, true
}
