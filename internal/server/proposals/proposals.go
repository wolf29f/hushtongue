// Package proposals serves the generated translations the GM is proposed for
// a source word.
package proposals

import (
	"context"
	"errors"
	"net/http"

	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/composer"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// Composer builds and applies the proposals.
type Composer interface {
	Propose(ctx context.Context, userID, wordID int) ([]composer.Proposal, error)
	Apply(ctx context.Context, userID, wordID int, parts []storage.TranslationPart) error
}

// Handlers serves the proposals routes.
type Handlers struct {
	composer Composer
}

// New creates the handlers on top of composer.
func New(composer Composer) *Handlers {
	return &Handlers{composer: composer}
}

// wordRef is a word of a part, without id when it isn't stored yet.
type wordRef struct {
	ID   int    `json:"id,omitzero"`
	Text string `json:"text"`
}

// part is a part of a proposal, as listed and as sent back to apply it.
type part struct {
	Kind   string  `json:"kind"`
	Source wordRef `json:"source"`
	Con    wordRef `json:"con"`
}

type proposalResponse struct {
	Parts    []part   `json:"parts"`
	Homonyms []string `json:"homonyms"`
}

type listResponse struct {
	Proposals []proposalResponse `json:"proposals"`
}

// List serves GET /api/words/{id}/translation-proposals: the ways to
// translate the source word, best first.
func (h *Handlers) List(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	proposals, err := h.composer.Propose(r.Context(), httpapi.User(r.Context()).ID, id)
	if err != nil {
		writeError(w, r, err)
		return
	}

	response := listResponse{Proposals: make([]proposalResponse, 0, len(proposals))}
	for _, proposal := range proposals {
		parts := make([]part, 0, len(proposal.Parts))
		for _, translationPart := range proposal.Parts {
			parts = append(parts, part{
				Kind:   translationPart.Kind,
				Source: wordRef{ID: translationPart.SourceID, Text: translationPart.Source},
				Con:    wordRef{ID: translationPart.ConID, Text: translationPart.Con},
			})
		}
		homonyms := proposal.Homonyms
		if homonyms == nil {
			homonyms = []string{}
		}
		response.Proposals = append(response.Proposals, proposalResponse{Parts: parts, Homonyms: homonyms})
	}
	httpapi.WriteJSON(w, http.StatusOK, response)
}

type applyRequest struct {
	Parts []part `json:"parts"`
}

// Apply serves POST /api/words/{id}/translation-proposals/apply: it stores
// the proposal with these parts, which must still be proposed.
func (h *Handlers) Apply(w http.ResponseWriter, r *http.Request) {
	id, ok := httpapi.PathID(w, r)
	if !ok {
		return
	}
	var req applyRequest
	if !httpapi.ReadJSON(w, r, &req) {
		return
	}

	parts := make([]storage.TranslationPart, 0, len(req.Parts))
	for _, part := range req.Parts {
		parts = append(parts, storage.TranslationPart{
			Kind:     part.Kind,
			SourceID: part.Source.ID,
			Source:   part.Source.Text,
			ConID:    part.Con.ID,
			Con:      part.Con.Text,
		})
	}
	if err := h.composer.Apply(r.Context(), httpapi.User(r.Context()).ID, id, parts); err != nil {
		writeError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func writeError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, composer.ErrNotSourceWord):
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidRequest, "La génération traduit un mot de la langue source.")
	case errors.Is(err, composer.ErrStaleProposal):
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidRequest, "Le dictionnaire a changé depuis : la proposition n'est plus valable.")
	default:
		httpapi.WriteServiceError(w, r, err)
	}
}
