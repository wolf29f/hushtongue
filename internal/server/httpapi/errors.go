// Package httpapi holds what the API's handlers share: the JSON requests and
// responses, the error format and the logged in user. It logs with the
// default slog logger.
package httpapi

import (
	"encoding/json/v2"
	"errors"
	"log/slog"
	"net/http"
	"strconv"

	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// ErrorCode identifies an error for the front to react to and to word in
// its language: a code never changes once the front relies on it.
type ErrorCode string

// Error codes of the API.
const (
	CodeInvalidRequest       ErrorCode = "invalid_request"
	CodeUnauthenticated      ErrorCode = "unauthenticated"
	CodeInvalidCredentials   ErrorCode = "invalid_credentials"
	CodeForbidden            ErrorCode = "forbidden"
	CodeCrossOrigin          ErrorCode = "cross_origin"
	CodeNotFound             ErrorCode = "not_found"
	CodeMethodNotAllowed     ErrorCode = "method_not_allowed"
	CodeRequestTooLarge      ErrorCode = "request_too_large"
	CodeUnsupportedMediaType ErrorCode = "unsupported_media_type"
	CodeInvalidLoginLink     ErrorCode = "invalid_login_link"
	CodeAlreadyExists        ErrorCode = "already_exists"
	CodeTooManyAttempts      ErrorCode = "too_many_attempts"
	CodeInternal             ErrorCode = "internal"
	CodeDatabaseUnavailable  ErrorCode = "database_unavailable"
	CodeWordRequired         ErrorCode = "word_required"
	CodePlayerNameRequired   ErrorCode = "player_name_required"
	CodeWordTooLong          ErrorCode = "word_too_long"
	CodePlayerNameTooLong    ErrorCode = "player_name_too_long"
	CodeTextTooLong          ErrorCode = "text_too_long"
	CodeStaleProposal        ErrorCode = "stale_proposal"
	CodeInvalidImportFile    ErrorCode = "invalid_import_file"
	CodeNameTaken            ErrorCode = "name_taken"
)

// Error is the body of every error response: Code is for the front to react
// to and to word, Message is for developers, Details holds data some errors
// need.
type Error struct {
	Code    ErrorCode      `json:"error"`
	Message string         `json:"message"`
	Details map[string]any `json:"details,omitempty"`
}

// WriteJSON answers with status and body encoded in JSON.
func WriteJSON(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.MarshalWrite(w, body); err != nil {
		slog.Error("Writing response failed", "error", err)
	}
}

// WriteError answers with status and an Error.
func WriteError(w http.ResponseWriter, status int, code ErrorCode, message string) {
	WriteJSON(w, status, Error{Code: code, Message: message})
}

// WriteInternalError logs err and answers with a 500.
func WriteInternalError(w http.ResponseWriter, r *http.Request, err error) {
	slog.Error("Request failed", "method", r.Method, "path", r.URL.Path, "error", err)
	WriteError(w, http.StatusInternalServerError, CodeInternal, "Internal error.")
}

// WriteServiceError answers with the response of an error common to every
// feature: a 404 for storage.ErrNotFound, a 409 for storage.ErrConflict, a
// 500 otherwise. A handler checks the errors of its own feature first.
func WriteServiceError(w http.ResponseWriter, r *http.Request, err error) {
	switch {
	case errors.Is(err, storage.ErrNotFound):
		WriteError(w, http.StatusNotFound, CodeNotFound, "Resource not found.")
	case errors.Is(err, storage.ErrConflict):
		WriteError(w, http.StatusConflict, CodeAlreadyExists, "This item already exists.")
	default:
		WriteInternalError(w, r, err)
	}
}

// PathID returns the id of the request's path. It answers with a 404 and
// returns false when the id isn't a number.
func PathID(w http.ResponseWriter, r *http.Request) (int, bool) {
	id, err := strconv.Atoi(r.PathValue("id"))
	if err != nil {
		WriteError(w, http.StatusNotFound, CodeNotFound, "Resource not found.")
		return 0, false
	}
	return id, true
}

// ReadJSON decodes the request body into v. It answers with an error and
// returns false when the body is invalid.
func ReadJSON(w http.ResponseWriter, r *http.Request, v any) bool {
	if err := json.UnmarshalRead(r.Body, v); err != nil {
		if _, ok := errors.AsType[*http.MaxBytesError](err); ok {
			WriteError(w, http.StatusRequestEntityTooLarge, CodeRequestTooLarge, "Request too large.")
			return false
		}
		WriteError(w, http.StatusBadRequest, CodeInvalidRequest, "Invalid request.")
		return false
	}
	return true
}
