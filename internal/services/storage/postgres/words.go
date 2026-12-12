package postgres

import (
	"context"
	"errors"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

func scanWord(row pgx.Row) (storage.Word, error) {
	var word storage.Word
	err := row.Scan(&word.ID, &word.Language, &word.Text, &word.Normalized, &word.Kind)
	return word, err
}

// AddWord stores a root. It returns a *storage.WordExistsError when the user
// has a root of the same language and normalized form.
func (s *Store) AddWord(ctx context.Context, userID int, language, text string) (storage.Word, error) {
	normalized := storage.Normalize(text)
	word, err := scanWord(s.pool.QueryRow(ctx,
		"INSERT INTO words (user_id, lang, text, normalized) VALUES ($1, $2, $3, $4) RETURNING id, lang, text, normalized, kind",
		userID, language, text, normalized,
	))
	if isViolation(err, uniqueViolation) {
		return storage.Word{}, s.existingWord(ctx, err, userID, 0, language, normalized, storage.KindRoot)
	}
	return word, err
}

// ListAllWords lists the user's words of language, in insertion order.
func (s *Store) ListAllWords(ctx context.Context, userID int, language string) ([]storage.Word, error) {
	rows, err := s.pool.Query(ctx,
		"SELECT id, lang, text, normalized, kind FROM words WHERE user_id = $1 AND lang = $2 ORDER BY id",
		userID, language,
	)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (storage.Word, error) {
		return scanWord(row)
	})
}

// likeEscaper escapes the wildcards of LIKE, which can be words themselves.
var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

// ListWords lists limit of the user's words of language containing search,
// ignoring case and diacritics, in alphabetical order from offset. It also
// counts all the words found, sending both queries at once.
func (s *Store) ListWords(ctx context.Context, userID int, language, search string, limit, offset int) (words []storage.Word, total int, err error) {
	search = likeEscaper.Replace(storage.Normalize(search))

	batch := &pgx.Batch{}
	batch.Queue(
		`SELECT count(*) FROM words WHERE user_id = $1 AND lang = $2 AND normalized LIKE '%' || $3 || '%'`,
		userID, language, search,
	).QueryRow(func(row pgx.Row) error {
		return row.Scan(&total)
	})
	batch.Queue(
		`SELECT id, lang, text, normalized, kind FROM words WHERE user_id = $1 AND lang = $2 AND normalized LIKE '%' || $3 || '%' `+
			`ORDER BY normalized, kind, id LIMIT $4 OFFSET $5`,
		userID, language, search, limit, offset,
	).Query(func(rows pgx.Rows) error {
		words, err = pgx.CollectRows(rows, func(row pgx.CollectableRow) (storage.Word, error) {
			return scanWord(row)
		})
		return err
	})
	if err := s.pool.SendBatch(ctx, batch).Close(); err != nil {
		return nil, 0, err
	}
	return words, total, nil
}

// Word returns the user's word, or storage.ErrNotFound.
func (s *Store) Word(ctx context.Context, userID, id int) (storage.Word, error) {
	word, err := scanWord(s.pool.QueryRow(ctx,
		"SELECT id, lang, text, normalized, kind FROM words WHERE id = $1 AND user_id = $2",
		id, userID,
	))
	return word, notFoundIfNoRows(err)
}

// SaveWord updates the word. It returns a *storage.WordExistsError when
// another word of the user has the same language, normalized form and kind.
func (s *Store) SaveWord(ctx context.Context, userID int, word storage.Word) (storage.Word, error) {
	word.Normalized = storage.Normalize(word.Text)
	saved, err := scanWord(s.pool.QueryRow(ctx,
		"UPDATE words SET lang = $1, text = $2, normalized = $3, kind = $4 WHERE id = $5 AND user_id = $6 RETURNING id, lang, text, normalized, kind",
		word.Language, word.Text, word.Normalized, word.Kind, word.ID, userID,
	))
	if isViolation(err, uniqueViolation) {
		return storage.Word{}, s.existingWord(ctx, err, userID, word.ID, word.Language, word.Normalized, word.Kind)
	}
	return saved, notFoundIfNoRows(err)
}

// existingWord turns the unique violation err into a
// *storage.WordExistsError naming the user's word it collides with.
func (s *Store) existingWord(ctx context.Context, err error, userID, id int, language, normalized, kind string) error {
	var existingID int
	lookupErr := s.pool.QueryRow(ctx,
		"SELECT id FROM words WHERE user_id = $1 AND lang = $2 AND normalized = $3 AND kind = $4 AND id != $5",
		userID, language, normalized, kind, id,
	).Scan(&existingID)
	if lookupErr != nil {
		return errors.Join(err, lookupErr)
	}
	return &storage.WordExistsError{ExistingID: existingID}
}

// MergeWords moves the translations of fromID to intoID, a word of the same
// language, then deletes fromID. A link both words share keeps intoID's.
func (s *Store) MergeWords(ctx context.Context, userID, fromID, intoID int) error {
	if fromID == intoID {
		return storage.ErrSameWord
	}

	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		language, err := wordLanguage(ctx, tx, userID, fromID)
		if err != nil {
			return err
		}
		intoLanguage, err := wordLanguage(ctx, tx, userID, intoID)
		if err != nil {
			return err
		}
		if language != intoLanguage {
			return storage.ErrDifferentLanguages
		}

		query := "INSERT INTO translations (user_id, source_word_id, con_word_id, origin, note, created_at) " +
			"SELECT user_id, $1, con_word_id, origin, note, created_at FROM translations WHERE source_word_id = $2 AND user_id = $3 " +
			"ON CONFLICT (source_word_id, con_word_id) DO NOTHING"
		if language == storage.LangCon {
			query = "INSERT INTO translations (user_id, source_word_id, con_word_id, origin, note, created_at) " +
				"SELECT user_id, source_word_id, $1, origin, note, created_at FROM translations WHERE con_word_id = $2 AND user_id = $3 " +
				"ON CONFLICT (source_word_id, con_word_id) DO NOTHING"
		}
		if _, err := tx.Exec(ctx, query, intoID, fromID, userID); err != nil {
			return err
		}

		// The cascade deletes fromID's remaining links
		_, err = tx.Exec(ctx, "DELETE FROM words WHERE id = $1 AND user_id = $2", fromID, userID)
		return err
	})
}

// DeleteWord deletes the word and, by cascade, its translations.
func (s *Store) DeleteWord(ctx context.Context, userID, id int) error {
	return notFoundIfNoneAffected(s.pool.Exec(ctx, "DELETE FROM words WHERE id = $1 AND user_id = $2", id, userID))
}

// ChangeWordKind sets the word's kind and deletes its translations, unless
// the kind is the same. It returns a *storage.WordExistsError when the user
// has a word of the same language and normalized form with that kind.
func (s *Store) ChangeWordKind(ctx context.Context, userID, id int, kind string) (storage.Word, error) {
	var word storage.Word
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		var err error
		word, err = scanWord(tx.QueryRow(ctx,
			"SELECT id, lang, text, normalized, kind FROM words WHERE id = $1 AND user_id = $2 FOR UPDATE",
			id, userID,
		))
		if err != nil {
			return notFoundIfNoRows(err)
		}
		if word.Kind == kind {
			return nil
		}

		if _, err := tx.Exec(ctx,
			"DELETE FROM translations WHERE (source_word_id = $1 OR con_word_id = $1) AND user_id = $2",
			id, userID,
		); err != nil {
			return err
		}

		if _, err := tx.Exec(ctx, "UPDATE words SET kind = $1 WHERE id = $2 AND user_id = $3", kind, id, userID); err != nil {
			return err
		}
		word.Kind = kind
		return nil
	})
	if isViolation(err, uniqueViolation) {
		return storage.Word{}, s.existingWord(ctx, err, userID, id, word.Language, word.Normalized, kind)
	}
	if err != nil {
		return storage.Word{}, err
	}
	return word, nil
}

func wordLanguage(ctx context.Context, q querier, userID, id int) (string, error) {
	var language string
	err := q.QueryRow(ctx, "SELECT lang FROM words WHERE id = $1 AND user_id = $2", id, userID).Scan(&language)
	return language, notFoundIfNoRows(err)
}

// upsertWordQuery returns the id of the user's word, inserting it when
// missing. Its arguments: user id, language, text, normalized text, kind.
const upsertWordQuery = "INSERT INTO words (user_id, lang, text, normalized, kind) VALUES ($1, $2, $3, $4, $5) " +
	"ON CONFLICT (user_id, lang, normalized, kind) DO UPDATE SET text = words.text RETURNING id"

// upsertWord returns the id of the user's word, inserting it when missing.
func upsertWord(ctx context.Context, q querier, userID int, language, text, kind string) (int, error) {
	var id int
	err := q.QueryRow(ctx, upsertWordQuery, userID, language, text, storage.Normalize(text), kind).Scan(&id)
	return id, err
}
