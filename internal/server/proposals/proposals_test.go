package proposals

import (
	"context"
	"encoding/json/v2"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"

	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/composer"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// fakeComposer proposes proposals and records the parts it is asked to
// apply. When err is set, every call fails with it.
type fakeComposer struct {
	proposals []composer.Proposal
	applied   []storage.TranslationPart
	err       error
}

func (c *fakeComposer) Propose(context.Context, int, int) ([]composer.Proposal, error) {
	return c.proposals, c.err
}

func (c *fakeComposer) Apply(_ context.Context, _, _ int, parts []storage.TranslationPart) error {
	c.applied = parts
	return c.err
}

// serve sends the request to the proposals routes, as the GM.
func serve(h *Handlers, method, path, body string) *httptest.ResponseRecorder {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/words/{id}/translation-proposals", h.List)
	mux.HandleFunc("POST /api/words/{id}/translation-proposals/apply", h.Apply)

	r := httptest.NewRequest(method, path, strings.NewReader(body))
	r = r.WithContext(httpapi.WithUser(r.Context(), storage.User{ID: 1, Name: "mj", Role: storage.RoleGM}))
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, r)
	return w
}

func assertError(t *testing.T, w *httptest.ResponseRecorder, status int, code httpapi.ErrorCode) {
	t.Helper()
	var body httpapi.Error
	if err := json.UnmarshalRead(w.Body, &body); err != nil {
		t.Fatalf("decoding body %s: %v", w.Body, err)
	}
	if w.Code != status || body.Code != code {
		t.Errorf("response = %d %s, want %d %s", w.Code, body.Code, status, code)
	}
}

// remer is a proposal of a known prefix and a generated root.
var remer = composer.Proposal{
	Parts: []storage.TranslationPart{
		{Kind: storage.KindPrefix, SourceID: 3, Source: "re", ConID: 4, Con: "ki"},
		{Kind: storage.KindRoot, Source: "mer", Con: "ailo"},
	},
	Homonyms: []string{"fleur"},
}

const remerJSON = `{"parts":[` +
	`{"kind":"prefix","source":{"id":3,"text":"re"},"con":{"id":4,"text":"ki"}},` +
	`{"kind":"root","source":{"text":"mer"},"con":{"text":"ailo"}}` +
	`],"homonyms":["fleur"]}`

func TestList(t *testing.T) {
	t.Run("lists the parts, without id for a word not stored yet", func(t *testing.T) {
		w := serve(New(&fakeComposer{proposals: []composer.Proposal{remer}}), http.MethodGet, "/api/words/1/translation-proposals", "")

		if want := `{"proposals":[` + remerJSON + `]}`; w.Code != http.StatusOK || w.Body.String() != want {
			t.Errorf("response = %d %s, want 200 %s", w.Code, w.Body, want)
		}
	})

	t.Run("refuses a con word", func(t *testing.T) {
		h := New(&fakeComposer{err: composer.ErrNotSourceWord})
		assertError(t, serve(h, http.MethodGet, "/api/words/1/translation-proposals", ""), http.StatusBadRequest, httpapi.CodeInvalidRequest)
	})

	t.Run("doesn't find a word of another user", func(t *testing.T) {
		h := New(&fakeComposer{err: storage.ErrNotFound})
		assertError(t, serve(h, http.MethodGet, "/api/words/1/translation-proposals", ""), http.StatusNotFound, httpapi.CodeNotFound)
	})
}

func TestApply(t *testing.T) {
	t.Run("applies the parts sent back", func(t *testing.T) {
		fake := &fakeComposer{}

		if w := serve(New(fake), http.MethodPost, "/api/words/1/translation-proposals/apply", remerJSON); w.Code != http.StatusNoContent {
			t.Fatalf("response = %d %s, want 204", w.Code, w.Body)
		}
		if !slices.Equal(fake.applied, remer.Parts) {
			t.Errorf("applied = %+v, want %+v", fake.applied, remer.Parts)
		}
	})

	t.Run("refuses a proposal no longer proposed", func(t *testing.T) {
		h := New(&fakeComposer{err: composer.ErrStaleProposal})
		assertError(t, serve(h, http.MethodPost, "/api/words/1/translation-proposals/apply", remerJSON), http.StatusBadRequest, httpapi.CodeInvalidRequest)
	})
}
