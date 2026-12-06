-- +goose Up
CREATE EXTENSION IF NOT EXISTS unaccent;

-- The search form of a text: case and accents folded, apostrophes and hyphens
-- straightened, for a search folded the same way
CREATE FUNCTION fold_text(text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE
RETURN translate(lower(unaccent('unaccent'::regdictionary, $1)), '’‘‐‑', '''''--');

-- Content and note on separate lines, so that a search doesn't span both
ALTER TABLE texts ADD COLUMN normalized TEXT
    GENERATED ALWAYS AS (fold_text(content || E'\n' || coalesce(note, ''))) STORED;
