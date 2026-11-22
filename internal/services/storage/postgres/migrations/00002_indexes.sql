-- +goose Up
CREATE INDEX translations_user_id ON translations (user_id);

CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- The dictionary filter: normalized LIKE '%…%'
CREATE INDEX words_normalized_trgm ON words USING gin (normalized gin_trgm_ops);
