// Package dictimport imports the dictionary exported by hushtongue v1 into the
// dictionary of the logged in user.
package dictimport

import (
	"context"
	"encoding/json/v2"
	"fmt"
	"net/http"
	"strings"

	"github.com/wolf29f/hushtongue/internal/server/httpapi"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// Store is the storage of the dictionary the handlers need.
type Store interface {
	ImportDictionary(ctx context.Context, userID int, words []storage.ImportedWord, translations []storage.ImportedTranslation) (storage.ImportResult, error)
}

// Handlers serves the import route.
type Handlers struct {
	store Store
}

// New creates the handlers on top of store.
func New(store Store) *Handlers {
	return &Handlers{store: store}
}

// The format and version of the export file of hushtongue v1.1.0.
const (
	exportFormat  = "hushtongue-export"
	exportVersion = 1
)

type exportFile struct {
	Format       string              `json:"format"`
	Version      int                 `json:"version"`
	Words        []exportWord        `json:"words"`
	Translations []exportTranslation `json:"translations"`
}

type exportWord struct {
	ID       int    `json:"id"`
	Language string `json:"lang"`
	Text     string `json:"text"`
	Kind     string `json:"kind"`
}

type exportTranslation struct {
	Source int    `json:"source"`
	Con    int    `json:"con"`
	Origin string `json:"origin"`
}

type importRequest struct {
	File []byte `json:"file"` // base64 in the JSON body
}

type importResponse struct {
	Words        int `json:"words_added"`
	Translations int `json:"translations_added"`
}

// Import serves POST /api/import: it adds the words and translations of the
// export file missing from the dictionary, and counts them.
func (h *Handlers) Import(w http.ResponseWriter, r *http.Request) {
	var req importRequest
	if !httpapi.ReadJSON(w, r, &req) {
		return
	}
	words, translations, err := parseFile(req.File)
	if err != nil {
		httpapi.WriteError(w, http.StatusBadRequest, httpapi.CodeInvalidImportFile, err.Error())
		return
	}

	result, err := h.store.ImportDictionary(r.Context(), httpapi.User(r.Context()).ID, words, translations)
	if err != nil {
		httpapi.WriteServiceError(w, r, err)
		return
	}
	httpapi.WriteJSON(w, http.StatusOK, importResponse{Words: result.Words, Translations: result.Translations})
}

// fileError is the reason a file is refused, for developers: the front
// words every refusal the same.
type fileError string

func (e fileError) Error() string {
	return string(e)
}

// parseFile reads and checks the export file.
func parseFile(data []byte) ([]storage.ImportedWord, []storage.ImportedTranslation, error) {
	var file exportFile
	if err := json.Unmarshal(data, &file); err != nil || file.Format != exportFormat {
		return nil, nil, fileError("The file isn't a hushtongue export.")
	}
	if file.Version != exportVersion {
		return nil, nil, fileError(fmt.Sprintf("Version %d of the export file isn't supported.", file.Version))
	}

	languages := make(map[int]string, len(file.Words)) // by id in the file
	words := make([]storage.ImportedWord, 0, len(file.Words))
	for _, word := range file.Words {
		text := strings.TrimSpace(word.Text)
		if (word.Language != storage.LangSource && word.Language != storage.LangCon) ||
			(word.Kind != storage.KindRoot && word.Kind != storage.KindPrefix && word.Kind != storage.KindSuffix) ||
			text == "" {
			return nil, nil, fileError(fmt.Sprintf("Word %d of the file is invalid.", word.ID))
		}
		if _, ok := languages[word.ID]; ok {
			return nil, nil, fileError(fmt.Sprintf("The file holds two words %d.", word.ID))
		}
		languages[word.ID] = word.Language
		words = append(words, storage.ImportedWord{ID: word.ID, Language: word.Language, Text: text, Kind: word.Kind})
	}

	translations := make([]storage.ImportedTranslation, 0, len(file.Translations))
	for _, translation := range file.Translations {
		if languages[translation.Source] != storage.LangSource ||
			languages[translation.Con] != storage.LangCon ||
			(translation.Origin != storage.OriginManual && translation.Origin != storage.OriginGenerated) {
			return nil, nil, fileError(fmt.Sprintf("Translation %d → %d of the file is invalid.", translation.Source, translation.Con))
		}
		translations = append(translations, storage.ImportedTranslation{SourceID: translation.Source, ConID: translation.Con, Origin: translation.Origin})
	}
	return words, translations, nil
}
