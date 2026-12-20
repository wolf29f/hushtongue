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

// LookupPlayersRoots returns, for each player in creation order, their con
// roots among the normalized forms, with their translations. It reads every
// player's dictionary: it serves the GM only.
func (s *Store) LookupPlayersRoots(ctx context.Context, normalized []string) ([]storage.PlayerRoots, error) {
	rows, err := s.pool.Query(ctx,
		"SELECT u.id, u.name, u.role, w.normalized, "+
			"ARRAY(SELECT s.text FROM translations t JOIN words s ON s.id = t.source_word_id WHERE t.con_word_id = w.id ORDER BY t.id) FROM users u "+
			"LEFT JOIN words w ON w.user_id = u.id AND w.lang = 'con' AND w.kind = 'root' AND w.normalized = ANY($1) "+
			"WHERE u.role = 'player' ORDER BY u.id",
		normalized,
	)
	if err != nil {
		return nil, err
	}
	var players []storage.PlayerRoots
	var player storage.User
	var form *string // null for a player without any of the roots
	var translations []string
	_, err = pgx.ForEachRow(rows, []any{&player.ID, &player.Name, &player.Role, &form, &translations}, func() error {
		if len(players) == 0 || players[len(players)-1].Player.ID != player.ID {
			players = append(players, storage.PlayerRoots{Player: player, Translations: make(map[string][]string)})
		}
		if form != nil {
			players[len(players)-1].Translations[*form] = translations
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return players, nil
}

// SuggestRoots returns up to limit roots of language close to search, the
// start of a word, best first, and whether more were left out. A root ranks
// by the similarity of search with its closest part, then the shorter first,
// then in alphabetical order.
func (s *Store) SuggestRoots(ctx context.Context, userID int, language, search string, limit int) (words []storage.Word, more bool, err error) {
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
			"SELECT id, lang, text, normalized, kind FROM words WHERE user_id = $1 AND lang = $2 AND kind = 'root' AND $3 <% normalized "+
				"ORDER BY word_similarity($3, normalized) DESC, length(normalized), normalized, id LIMIT $4",
			userID, language, normalized, limit+1,
		)
		if err != nil {
			return err
		}
		words, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (storage.Word, error) {
			return scanWord(row)
		})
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

// LeadingWords returns the words of language and kind the normalized text
// starts with, shorter than it, the shortest first, then in alphabetical
// order.
func (s *Store) LeadingWords(ctx context.Context, userID int, language, kind, normalized string) ([]storage.Word, error) {
	// Looking the starts up one by one uses the unique index, where
	// starts_with would read every word of the kind
	var starts []string
	for index := range normalized {
		if index > 0 {
			starts = append(starts, normalized[:index])
		}
	}
	rows, err := s.pool.Query(ctx,
		"SELECT id, lang, text, normalized, kind FROM words WHERE user_id = $1 AND lang = $2 AND kind = $3 "+
			"AND normalized = ANY($4) ORDER BY length(normalized), normalized, id",
		userID, language, kind, starts,
	)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (storage.Word, error) {
		return scanWord(row)
	})
}

// CompleteWords returns up to limit words of language and kind starting with
// the normalized start, the shortest first, then in alphabetical order, and
// whether more were left out.
func (s *Store) CompleteWords(ctx context.Context, userID int, language, kind, start string, limit int) (words []storage.WordRef, more bool, err error) {
	rows, err := s.pool.Query(ctx,
		"SELECT id, text FROM words WHERE user_id = $1 AND lang = $2 AND kind = $3 AND starts_with(normalized, $4) "+
			"ORDER BY length(normalized), normalized, id LIMIT $5",
		userID, language, kind, start, limit+1,
	)
	if err != nil {
		return nil, false, err
	}
	words, err = pgx.CollectRows(rows, pgx.RowToStructByPos[storage.WordRef])
	if err != nil {
		return nil, false, err
	}
	if len(words) > limit {
		words, more = words[:limit], true
	}
	return words, more, nil
}
