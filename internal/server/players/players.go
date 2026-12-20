// Package players lets the GM manage the players and their login links, and
// see what each player knows of con words.
package players

import (
	"context"
	"errors"
	"net/http"
	"net/url"
	"strings"
	"unicode/utf8"

	"github.com/wolf29f/hushtongue/internal/server/auth"
	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// Store is the storage of the players the handlers need.
type Store interface {
	ListPlayers(ctx context.Context) ([]storage.User, error)
	CreatePlayer(ctx context.Context, name string, loginLinkHash []byte) (storage.User, error)
	SetPlayerLoginLink(ctx context.Context, id int, loginLinkHash []byte) error
	DeletePlayer(ctx context.Context, id int) error
	LookupPlayersRoots(ctx context.Context, normalized []string) ([]storage.PlayerRoots, error)
}

// Handlers serves the players routes.
type Handlers struct {
	publicURL *url.URL // nil when deduced from each request
	store     Store
}

// New creates the handlers on top of store. The login links point to
// publicURL, or to the address each request was sent to when nil.
func New(publicURL *url.URL, store Store) *Handlers {
	return &Handlers{publicURL: publicURL, store: store}
}

type playerResponse struct {
	ID   int    `json:"id"`
	Name string `json:"name"`
}

// List serves GET /api/players: the players, in creation order.
func (h *Handlers) List(w http.ResponseWriter, r *http.Request) {
	players, err := h.store.ListPlayers(r.Context())
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	response := make([]playerResponse, 0, len(players))
	for _, player := range players {
		response = append(response, playerResponse{ID: player.ID, Name: player.Name})
	}
	httpapi.WriteJSON(w, http.StatusOK, response)
}

type createRequest struct {
	Name string `json:"name"`
}

type createResponse struct {
	ID        int    `json:"id"`
	Name      string `json:"name"`
	LoginLink string `json:"login_link"`
}

// Create serves POST /api/players: it creates a player and returns their
// login link, shown this once.
func (h *Handlers) Create(w http.ResponseWriter, r *http.Request) {
	var req createRequest
	if !httpapi.ReadJSON(w, r, &req) {
		return
	}
	name := strings.TrimSpace(req.Name)
	if name == "" {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodePlayerNameRequired, "The player's name is required.")
		return
	}
	if utf8.RuneCountInString(name) > storage.MaxNameLength {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodePlayerNameTooLong, "The player's name is too long.")
		return
	}

	token, loginLinkHash, err := auth.NewToken()
	if err != nil {
		httpapi.WriteInternalError(w, r, err)
		return
	}
	player, err := h.store.CreatePlayer(r.Context(), name, loginLinkHash)
	if err != nil {
		if errors.Is(err, storage.ErrNameTaken) {
			httpapi.WriteError(w, http.StatusConflict, httpapi.CodeNameTaken, "This name is already taken.")
			return
		}
		httpapi.WriteServiceError(w, r, err)
		return
	}
	httpapi.WriteJSON(w, http.StatusCreated, createResponse{ID: player.ID, Name: player.Name, LoginLink: h.loginLink(r, token)})
}

type loginLinkResponse struct {
	LoginLink string `json:"login_link"`
}

// RegenerateLoginLink serves POST /api/players/{id}/login-link: it replaces
// the player's login link, ends their sessions and returns the new link,
// shown this once.
func (h *Handlers) RegenerateLoginLink(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	token, loginLinkHash, err := auth.NewToken()
	if err != nil {
		httpapi.WriteInternalError(w, r, err)
		return
	}
	if err := h.store.SetPlayerLoginLink(r.Context(), id, loginLinkHash); err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	httpapi.WriteJSON(w, http.StatusOK, loginLinkResponse{LoginLink: h.loginLink(r, token)})
}

// Delete serves DELETE /api/players/{id}: it deletes the player with their
// dictionary, texts and sessions.
func (h *Handlers) Delete(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	if err := h.store.DeletePlayer(r.Context(), id); err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type vocabularyRequest struct {
	Words []string `json:"words"` // con words
}

type playerVocabulary struct {
	ID           int                 `json:"id"`
	Name         string              `json:"name"`
	Translated   []string            `json:"translated"`
	Untranslated []string            `json:"untranslated"`
	Unknown      []string            `json:"unknown"`
	Translations map[string][]string `json:"translations"` // the source words of each con word noted, keyed as sent
}

type vocabularyResponse struct {
	Players []playerVocabulary `json:"players"`
}

// ReadVocabulary serves QUERY /api/players/vocabulary: for each player, the
// con words they have noted with a translation, without one, and those they
// don't know, with their translations. A word is listed once per normalized
// form, spelled as first sent.
func (h *Handlers) ReadVocabulary(w http.ResponseWriter, r *http.Request) {
	var req vocabularyRequest
	if !httpapi.ReadJSON(w, r, &req) {
		return
	}

	var words, normalized []string
	seen := make(map[string]bool)
	forms := make(map[string]string) // the normalized form of each word as sent
	for _, word := range req.Words {
		word = strings.TrimSpace(word)
		form := storage.Normalize(word)
		if form == "" {
			continue
		}
		forms[word] = form
		if seen[form] {
			continue
		}
		seen[form] = true
		words = append(words, word)
		normalized = append(normalized, form)
	}
	players, err := h.store.LookupPlayersRoots(r.Context(), normalized)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}

	response := vocabularyResponse{Players: make([]playerVocabulary, 0, len(players))}
	for _, player := range players {
		vocabulary := playerVocabulary{
			ID:           player.Player.ID,
			Name:         player.Player.Name,
			Translated:   []string{},
			Untranslated: []string{},
			Unknown:      []string{},
			Translations: make(map[string][]string),
		}
		for i, form := range normalized {
			translations, known := player.Translations[form]
			switch {
			case len(translations) > 0:
				vocabulary.Translated = append(vocabulary.Translated, words[i])
			case known:
				vocabulary.Untranslated = append(vocabulary.Untranslated, words[i])
			default:
				vocabulary.Unknown = append(vocabulary.Unknown, words[i])
			}
		}
		for word, form := range forms {
			if translations, known := player.Translations[form]; known {
				vocabulary.Translations[word] = translations
			}
		}
		response.Players = append(response.Players, vocabulary)
	}
	httpapi.WriteJSON(w, http.StatusOK, response)
}

// loginLink returns the login link of token: the front's page /login/{token}
// on the public URL, or on the address the request was sent to.
func (h *Handlers) loginLink(r *http.Request, token string) string {
	base := h.publicURL
	if base == nil {
		scheme := "http"
		if r.TLS != nil {
			scheme = "https"
		}
		// Set by the reverse proxy, which terminates HTTPS
		if proto := r.Header.Get("X-Forwarded-Proto"); proto == "http" || proto == "https" {
			scheme = proto
		}
		base = &url.URL{Scheme: scheme, Host: r.Host}
	}
	return base.JoinPath("login", token).String()
}
