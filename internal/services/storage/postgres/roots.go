package postgres

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// LookupRoots returns the user's roots of language among the normalized
// forms, with their translations, keyed by normalized form. A form without
// a root is missing from the map.
func (s *Store) LookupRoots(ctx context.Context, userID int, language string, normalized []string) (map[string]storage.WordSheet, error) {
	query := "SELECT w.normalized, w.id, w.text, t.id, o.id, coalesce(o.text, ''), coalesce(t.origin, ''), coalesce(t.note, '') FROM words w " +
		"LEFT JOIN translations t ON t.source_word_id = w.id LEFT JOIN words o ON o.id = t.con_word_id " +
		"WHERE w.user_id = $1 AND w.lang = $2 AND w.kind = 'root' AND w.normalized = ANY($3) ORDER BY w.id, t.id"
	if language == storage.LangCon {
		query = "SELECT w.normalized, w.id, w.text, t.id, o.id, coalesce(o.text, ''), coalesce(t.origin, ''), coalesce(t.note, '') FROM words w " +
			"LEFT JOIN translations t ON t.con_word_id = w.id LEFT JOIN words o ON o.id = t.source_word_id " +
			"WHERE w.user_id = $1 AND w.lang = $2 AND w.kind = 'root' AND w.normalized = ANY($3) ORDER BY w.id, t.id"
	}

	rows, err := s.pool.Query(ctx, query, userID, language, normalized)
	if err != nil {
		return nil, err
	}
	sheets := make(map[string]storage.WordSheet)
	var form string
	var word storage.WordRef
	var translationID, otherID *int // null for a root without translation
	var translation storage.Translation
	_, err = pgx.ForEachRow(rows, []any{&form, &word.ID, &word.Text, &translationID, &otherID, &translation.Word.Text, &translation.Origin, &translation.Note}, func() error {
		sheet := sheets[form]
		sheet.Word = word
		if translationID != nil {
			translation.ID, translation.Word.ID = *translationID, *otherID
			sheet.Translations = append(sheet.Translations, translation)
		}
		sheets[form] = sheet
		return nil
	})
	if err != nil {
		return nil, err
	}
	return sheets, nil
}

// SuggestRoots returns up to limit roots of language close to search, the
// start of a word, best first, and whether more were left out. A root ranks
// by the similarity of search with its closest part, then the shorter first,
// then in alphabetical order.
func (s *Store) SuggestRoots(ctx context.Context, userID int, language, search string, limit int) (words []storage.WordRef, more bool, err error) {
	normalized := storage.Normalize(search)
	if normalized == "" {
		return nil, false, nil
	}
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		// The default threshold, 0.6, finds nothing for a single letter
		if _, err := tx.Exec(ctx, "SELECT set_config('pg_trgm.word_similarity_threshold', '0.3', true)"); err != nil {
			return err
		}
		rows, err := tx.Query(ctx,
			"SELECT id, text FROM words WHERE user_id = $1 AND lang = $2 AND kind = 'root' AND $3 <% normalized "+
				"ORDER BY word_similarity($3, normalized) DESC, length(normalized), normalized, id LIMIT $4",
			userID, language, normalized, limit+1,
		)
		if err != nil {
			return err
		}
		words, err = pgx.CollectRows(rows, pgx.RowToStructByPos[storage.WordRef])
		return err
	})
	if err != nil {
		return nil, false, err
	}
	if len(words) > limit {
		words, more = words[:limit], true
	}
	return words, more, nil
}
