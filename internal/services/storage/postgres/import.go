package postgres

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/wolf29f/hushtongue/internal/services/storage"
)

// ImportDictionary adds the words and translations missing from the user's
// dictionary, in one transaction. A word matches a stored one of the same
// language, normalized form and kind, a translation one of the same words.
func (s *Store) ImportDictionary(ctx context.Context, userID int, words []storage.ImportedWord, translations []storage.ImportedTranslation) (storage.ImportResult, error) {
	var result storage.ImportResult
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		wordsBefore, translationsBefore, err := countDictionary(ctx, tx, userID)
		if err != nil {
			return err
		}

		// The queries go in batches, sent in one round trip each
		ids := make(map[int]int, len(words)) // stored id by imported id
		wordBatch := &pgx.Batch{}
		for _, word := range words {
			wordBatch.Queue(
				"INSERT INTO words (user_id, lang, text, normalized, kind) VALUES ($1, $2, $3, $4, $5) "+
					"ON CONFLICT (user_id, lang, normalized, kind) DO UPDATE SET text = words.text RETURNING id",
				userID, word.Language, word.Text, storage.Normalize(word.Text), word.Kind,
			).QueryRow(func(row pgx.Row) error {
				var id int
				err := row.Scan(&id)
				ids[word.ID] = id
				return err
			})
		}
		if err := tx.SendBatch(ctx, wordBatch).Close(); err != nil {
			return err
		}

		translationBatch := &pgx.Batch{}
		for _, translation := range translations {
			translationBatch.Queue(
				"INSERT INTO translations (user_id, source_word_id, con_word_id, origin) VALUES ($1, $2, $3, $4) "+
					"ON CONFLICT (source_word_id, con_word_id) DO NOTHING",
				userID, ids[translation.SourceID], ids[translation.ConID], translation.Origin,
			)
		}
		if err := tx.SendBatch(ctx, translationBatch).Close(); err != nil {
			return err
		}

		wordsAfter, translationsAfter, err := countDictionary(ctx, tx, userID)
		if err != nil {
			return err
		}
		result = storage.ImportResult{Words: wordsAfter - wordsBefore, Translations: translationsAfter - translationsBefore}
		return nil
	})
	return result, err
}

func countDictionary(ctx context.Context, q querier, userID int) (words, translations int, err error) {
	err = q.QueryRow(ctx,
		"SELECT (SELECT count(*) FROM words WHERE user_id = $1), (SELECT count(*) FROM translations WHERE user_id = $1)",
		userID,
	).Scan(&words, &translations)
	return words, translations, err
}
