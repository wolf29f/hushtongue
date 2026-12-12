// Package server serves the hushtongue API: it wires the handlers of each
// feature to their routes.
package server

import (
	"context"
	"io/fs"
	"log/slog"
	"net/http"
	"time"

	"github.com/wolf29f/hushtongue/internal/config"
	"github.com/wolf29f/hushtongue/internal/server/auth"
	"github.com/wolf29f/hushtongue/internal/server/dictimport"
	"github.com/wolf29f/hushtongue/internal/server/frontend"
	"github.com/wolf29f/hushtongue/internal/server/health"
	"github.com/wolf29f/hushtongue/internal/server/middleware"
	"github.com/wolf29f/hushtongue/internal/server/players"
	"github.com/wolf29f/hushtongue/internal/server/proposals"
	"github.com/wolf29f/hushtongue/internal/server/settings"
	"github.com/wolf29f/hushtongue/internal/server/texts"
	"github.com/wolf29f/hushtongue/internal/server/translate"
	"github.com/wolf29f/hushtongue/internal/server/translations"
	"github.com/wolf29f/hushtongue/internal/server/words"
	"github.com/wolf29f/hushtongue/internal/services/composer"
	"github.com/wolf29f/hushtongue/internal/services/storage/postgres"
	"github.com/wolf29f/hushtongue/internal/services/suggester"
)

const (
	readHeaderTimeout = 5 * time.Second
	readTimeout       = 30 * time.Second
	writeTimeout      = 30 * time.Second
	idleTimeout       = 2 * time.Minute

	// maxBodySize is the limit of a request body, sized for the import of a
	// v1 dictionary.
	maxBodySize = 10 << 20 // 10 MB
)

// Server holds the handlers of each feature and the front.
type Server struct {
	front        http.Handler
	sessions     *middleware.Sessions
	auth         *auth.Handlers
	health       *health.Handlers
	settings     *settings.Handlers
	players      *players.Handlers
	words        *words.Handlers
	translations *translations.Handlers
	translate    *translate.Handlers
	proposals    *proposals.Handlers
	texts        *texts.Handlers
	dictimport   *dictimport.Handlers
}

// New creates the server on top of store, serving the built front in front.
func New(cfg config.Config, store *postgres.Store, front fs.FS) *Server {
	return &Server{
		front:        frontend.Handler(front),
		sessions:     middleware.NewSessions(cfg, store),
		auth:         auth.New(cfg, store),
		health:       health.New(store),
		settings:     settings.New(cfg),
		players:      players.New(cfg.PublicURL, store),
		words:        words.New(store),
		translations: translations.New(store),
		translate:    translate.New(store, suggester.New(store)),
		proposals:    proposals.New(composer.New(store)),
		texts:        texts.New(store),
		dictimport:   dictimport.New(store),
	}
}

// HTTPServer returns the HTTP server serving the API on addr.
func (s *Server) HTTPServer(addr string) *http.Server {
	return &http.Server{
		Addr:              addr,
		Handler:           s.routes(),
		ReadHeaderTimeout: readHeaderTimeout,
		ReadTimeout:       readTimeout,
		WriteTimeout:      writeTimeout,
		IdleTimeout:       idleTimeout,
		ErrorLog:          slog.NewLogLogger(slog.Default().Handler(), slog.LevelError),
	}
}

// PurgeSessions deletes the expired sessions now, then once a day until ctx
// is done.
func (s *Server) PurgeSessions(ctx context.Context) {
	s.auth.PurgeSessions(ctx)
}

func (s *Server) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health/live", s.health.Live)
	mux.HandleFunc("GET /api/health/ready", s.health.Ready)
	mux.HandleFunc("GET /api/settings", s.settings.Get)

	mux.HandleFunc("POST /api/login", s.auth.Login)
	mux.HandleFunc("POST /api/login/link", s.auth.LoginWithLink)
	mux.HandleFunc("POST /api/logout", s.auth.Logout)
	mux.Handle("GET /api/me", s.sessions.RequireSession(http.HandlerFunc(s.auth.Me)))

	mux.Handle("GET /api/players", s.sessions.RequireGM(http.HandlerFunc(s.players.List)))
	mux.Handle("POST /api/players", s.sessions.RequireGM(http.HandlerFunc(s.players.Create)))
	mux.Handle("POST /api/players/{id}/login-link", s.sessions.RequireGM(http.HandlerFunc(s.players.RegenerateLoginLink)))
	mux.Handle("DELETE /api/players/{id}", s.sessions.RequireGM(http.HandlerFunc(s.players.Delete)))
	// QUERY (RFC 10008) is the safe method with a body
	mux.Handle("QUERY /api/players/vocabulary", s.sessions.RequireGM(http.HandlerFunc(s.players.ReadVocabulary)))

	mux.Handle("GET /api/words", s.sessions.RequireSession(http.HandlerFunc(s.words.List)))
	mux.Handle("POST /api/words", s.sessions.RequireSession(http.HandlerFunc(s.words.Add)))
	mux.Handle("GET /api/words/{id}", s.sessions.RequireSession(http.HandlerFunc(s.words.Get)))
	mux.Handle("PUT /api/words/{id}/text", s.sessions.RequireSession(http.HandlerFunc(s.words.Rename)))
	mux.Handle("DELETE /api/words/{id}", s.sessions.RequireSession(http.HandlerFunc(s.words.Delete)))
	mux.Handle("POST /api/words/{id}/merge", s.sessions.RequireSession(http.HandlerFunc(s.words.Merge)))
	mux.Handle("PUT /api/words/{id}/kind", s.sessions.RequireGM(http.HandlerFunc(s.words.ChangeKind)))

	mux.Handle("POST /api/words/{id}/translations", s.sessions.RequireSession(http.HandlerFunc(s.translations.Add)))
	mux.Handle("PUT /api/translations/{id}/note", s.sessions.RequireSession(http.HandlerFunc(s.translations.SetNote)))
	mux.Handle("DELETE /api/translations/{id}", s.sessions.RequireSession(http.HandlerFunc(s.translations.Delete)))

	mux.Handle("QUERY /api/tokens", s.sessions.RequireSession(http.HandlerFunc(s.translate.ReadTokens)))
	mux.Handle("GET /api/suggestions", s.sessions.RequireSession(http.HandlerFunc(s.translate.Suggest)))

	mux.Handle("GET /api/words/{id}/translation-proposals", s.sessions.RequireGM(http.HandlerFunc(s.proposals.List)))
	mux.Handle("POST /api/words/{id}/translation-proposals/apply", s.sessions.RequireGM(http.HandlerFunc(s.proposals.Apply)))

	mux.Handle("GET /api/texts", s.sessions.RequireSession(http.HandlerFunc(s.texts.List)))
	mux.Handle("POST /api/texts", s.sessions.RequireSession(http.HandlerFunc(s.texts.Add)))
	mux.Handle("GET /api/texts/{id}", s.sessions.RequireSession(http.HandlerFunc(s.texts.Get)))
	mux.Handle("PUT /api/texts/{id}", s.sessions.RequireSession(http.HandlerFunc(s.texts.Update)))
	mux.Handle("DELETE /api/texts/{id}", s.sessions.RequireSession(http.HandlerFunc(s.texts.Delete)))

	mux.Handle("POST /api/import", s.sessions.RequireSession(http.HandlerFunc(s.dictimport.Import)))

	root := http.NewServeMux()
	root.Handle("/api/", middleware.JSON(mux))
	root.Handle("/", s.front)
	return http.MaxBytesHandler(middleware.SecurityHeaders(middleware.CrossOrigin(root)), maxBodySize)
}
