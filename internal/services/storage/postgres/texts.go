package postgres

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

func scanSavedText(row pgx.Row) (storage.SavedText, error) {
	var text storage.SavedText
	err := row.Scan(&text.ID, &text.Language, &text.Content, &text.Note, &text.CreatedAt, &text.UpdatedAt)
	return text, err
}

// ListSavedTexts returns the user's saved texts whose content or note
// contains search, ignoring case and diacritics, the most recently saved
// first.
func (s *Store) ListSavedTexts(ctx context.Context, userID int, search string) ([]storage.SavedText, error) {
	rows, err := s.pool.Query(ctx,
		"SELECT id, lang, content, coalesce(note, ''), created_at, updated_at FROM texts "+
			"WHERE user_id = $1 AND strpos(normalized, fold_text($2)) > 0 ORDER BY updated_at DESC, id DESC",
		userID, search,
	)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (storage.SavedText, error) {
		return scanSavedText(row)
	})
}

// SavedText returns the user's saved text, or storage.ErrNotFound.
func (s *Store) SavedText(ctx context.Context, userID, id int) (storage.SavedText, error) {
	text, err := scanSavedText(s.pool.QueryRow(ctx,
		"SELECT id, lang, content, coalesce(note, ''), created_at, updated_at FROM texts WHERE id = $1 AND user_id = $2",
		id, userID,
	))
	return text, notFoundIfNoRows(err)
}

// AddSavedText saves a text of the user. An empty note is none.
func (s *Store) AddSavedText(ctx context.Context, userID int, text storage.SavedText) (storage.SavedText, error) {
	return scanSavedText(s.pool.QueryRow(ctx,
		"INSERT INTO texts (user_id, lang, content, note) VALUES ($1, $2, $3, NULLIF($4, '')) "+
			"RETURNING id, lang, content, coalesce(note, ''), created_at, updated_at",
		userID, text.Language, text.Content, text.Note,
	))
}

// UpdateSavedText replaces the language, content and note of the user's
// saved text. An empty note removes it.
func (s *Store) UpdateSavedText(ctx context.Context, userID int, text storage.SavedText) (storage.SavedText, error) {
	saved, err := scanSavedText(s.pool.QueryRow(ctx,
		"UPDATE texts SET lang = $1, content = $2, note = NULLIF($3, ''), updated_at = now() WHERE id = $4 AND user_id = $5 "+
			"RETURNING id, lang, content, coalesce(note, ''), created_at, updated_at",
		text.Language, text.Content, text.Note, text.ID, userID,
	))
	return saved, notFoundIfNoRows(err)
}

// DeleteSavedText deletes the user's saved text.
func (s *Store) DeleteSavedText(ctx context.Context, userID, id int) error {
	return notFoundIfNoneAffected(s.pool.Exec(ctx, "DELETE FROM texts WHERE id = $1 AND user_id = $2", id, userID))
}
