# hushtongue v2 — spec

A self-hosted web app to build a conlang and use it in a tabletop RPG: a Go server serving a JSON API and the React front, on Postgres, in a single Docker image.

## Scope

- Translation of freely typed text, in both directions: words colored by what the dictionary knows of them, suggestions while typing, one translation chosen per word, translations added and deleted from the page, unknown words saved, translated text copied, text pasted.
- Dictionary: list per language with filter and pagination, word addition, word sheet (translations, addition by existing or new word, note, link deletion, renaming with a merge offer, word deletion).
- GM only: word kinds (root, prefix, suffix; changing the kind deletes the word's translations, after confirmation), translation generation with decompositions, ranked proposals and homonyms flagged.
- Saved texts and private notes.
- Import of the dictionary exported by v1 (`v1.1.0`).
- Accounts: one GM, players logged in with a login link. Each has their own dictionary.
- Usable on a computer and on a phone, at the gaming table.

## Users and roles

- Two roles, `gm` and `player`. The server checks the GM's functions against the session's role; the front hides them.
- A single GM, identified by its role: a single `gm` row in `users`, created at startup, whose name follows `HUSHTONGUE_GM_USERNAME`. Changing that name keeps the account and its dictionary. The password isn't stored: it is compared with `HUSHTONGUE_GM_PASSWORD` in constant time. A hash in the database would bring nothing while the configuration holds the password in clear; the `.env` is protected by its permissions (`chmod 600`).
- Players are created by the GM (a displayed, unique name), without a password.
- Each user, GM included, has their own dictionary, texts and notes; nobody sees another's data.
- Default direction: the language the user knows the least, the source language for the GM, the conlang for a player. It applies to the translation and to the dictionary.

## Authentication

- Session: an `HttpOnly`, `SameSite=Lax` cookie holding a random token, of which the database keeps only the SHA-256 hash. Sliding expiration of 30 days for the GM, 1 year for a player, pushed back at most once a day so as not to write to the database on each request. Each request reads its session from the database, without cache, so that logging out and regenerating a link take effect at once. Expired sessions are purged at startup, then once a day.
- The cookie is `Secure`, unless `HUSHTONGUE_PUBLIC_URL` is `http://`: Safari refuses a `Secure` cookie on `http://localhost`.
- GM login: name and password, 5 attempts per minute and per IP, 20 per minute from every IP, so that a forged IP can't escape the limit. The password has at least 12 characters, checked at startup. Behind the reverse proxy, the client's IP is the last entry of `X-Forwarded-For`, the one the proxy adds and the client can't forge: the server must not be reachable without the proxy. The attempts are counted in memory: the server runs as a single instance.
- Login link: reusable until regenerated. It opens the front's page `/login/{token}`, which calls `POST /api/login/link`; the server creates the session and sets the cookie, then the front drops the token from the URL. A `GET` creating the session would be triggered by the link previews of messaging apps.
- The link's token is stored hashed: the link is shown only once, when created or regenerated. Regenerating a player's link invalidates the old one and ends their sessions. Deleting a player deletes their dictionary, texts and sessions.
- CSRF protection of every modifying request (method other than `GET`, `HEAD` and `OPTIONS`):
  - `SameSite=Lax`: the browser doesn't attach the cookie to a request from another site;
  - `http.CrossOriginProtection`: refuses (`403`) a request whose `Sec-Fetch-Site` isn't `same-origin`, or, without that header, whose `Origin` differs from the `Host`;
  - `Content-Type: application/json` required (`415`), even without a body: a form from another site can't send it without a CORS preflight.

## Vocabulary

One term per notion, in the spec, the interface and the code; a name never means two things.

| Notion | Term | Code |
| --- | --- | --- |
| Dictionary entry, root, prefix or suffix | word | `Word` |
| Word reduced to its id and text, when cited | word ref | `WordRef` |
| Kind of a word | kind | `Kind` (`root`, `prefix`, `suffix`) |
| Language of a word or a text | language | `Language`, `lang` (`source`, `con`) |
| Form of a word without case or accents, searched on | normalized form | `normalized` |
| Link between a source word and a conlang word | translation | `Translation` |
| A word and its translations | sheet | `WordSheet` |
| Piece of the typed text, word or symbol | token | `Token` |
| Root whose normalized form is a token's | token's root | `root_id` |
| What the dictionary knows of a token | status | `Status` (`unknown`, `untranslated`, `translated`) |
| Completions proposed for the word being typed, a root alone or with known affixes | suggestions | `Suggestions`, `suggest` |
| Words found by a search | results | `results` |
| Text rebuilt with the chosen translations | translated text | `translatedText` |
| Addition of a word to the dictionary | add | `add` (`AddWord`, `addWord`) |
| Magic link logging a player in | login link | `LoginLink` |
| Split of a source word into known prefixes, a root and known suffixes | decomposition | `decompose`, `decomposition` |
| Piece of a decomposition with the conlang word translating it | part | `TranslationPart`, `parts` |
| Way to translate a source word, made of parts, proposed by the generation | proposal | `Proposal` |
| Source word already translated by the conlang word a proposal would form | homonym | `Homonyms` |
| Typed text kept to come back to it, read again with the dictionary of the moment | saved text | `SavedText` (`texts` in the API), its content `content` |

"Translation" only means the link between two words: the act of translating and its result only take the verb (`translate`) or the adjective (`translated`).

## Translation

- The typed text is split on the server into tokens, words and symbols. Each punctuation mark or symbol (`?`, `!`, `,`, `«`, `…`…) is a token of its own: `viens?` gives `viens` and `?`. The apostrophe, the hyphen and the underscore stay in the word between two letters or digits: `aujourd'hui`, `peut-être`, `mot_composé` are single tokens.
- `Normalize` gives the normalized form: case folding (`cases.Fold`), accents and compatibility forms stripped (NFKD: `ﬁ` gives `fi`), apostrophe and hyphen variants brought back to `'` and `-`, which the split also recognizes. The split and `Normalize` exist only in Go, so as not to diverge.
- A token's status: `unknown` (no root), `untranslated` (a root without translation), `translated`. It reads without the colors: a style is added to the color. An unknown symbol is copied as is and shown as neutral.
- A symbol is added to the dictionary like a word (`?`, translated by a conlang word marking the question) and looked up as is. « Mémoriser les nouveaux mots » (save the new words) ignores the symbols; one is added from the dictionary or with the translation page's `+`.
- Translated text: the typed spaces are kept between the tokens. A symbol translated by a word is spaced like a word (`tu viens?` gives `kaso na`); a word translated by a symbol is glued to the previous token (`kaso na` gives `viens?`). A token without translation is copied.
- Suggestions: 5, `…` when there are others, in both languages. The roots close to the start of the word are found with `pg_trgm` (`word_similarity`), ranked by similarity, then the shortest, then alphabetically. In this order:
  - the close roots starting with the word;
  - the word starting with known prefixes: the roots starting with the rest, after those prefixes, the fewer prefixes first, then the shortest, then alphabetically (`redéc` gives `re·découvrir`);
  - the word made of known prefixes, a known root, known suffixes, then the start of a suffix: the known suffixes starting with it, the shortest first, then alphabetically (`kasol` gives `kaso·li`);
  - the other close roots, after the compounds, which match exactly what's typed: `kasol` doesn't complete to `kaso` by default.
- A completion is suggested once, from its first source: a root `remer` hides `re·mer`.
- A suggestion lists its parts, separated by a middle dot (`·`) in the list; the word being typed keeps an apostrophe, a hyphen or an underscore typed right after it (`pas_`); choosing it replaces that word with the parts glued together, with the dictionary's spelling. A compound typed this way stays unknown until it's added to the dictionary: nothing is added on the user's behalf.
- A translation's note: on hover of each translation, and under the token for the chosen translation, so that it also reads on a touch screen.
- Players' vocabulary (GM): under the translated text, one row per player with how many of the text's con words they noted with a translation, a gauge of the three statuses told apart by their fill (full, hatched, empty) rather than by color alone, and the words they noted without translation and those they don't know. The con words are the typed words of a conlang text, or the chosen translations of a source text, the untranslated words and the symbols left out. It reads only the players' roots: a compound or a word spelled otherwise counts as unknown.
- Keyboard shortcuts: moving through the suggestions, choosing the translations, `+` to add one, Delete to delete it; every action stays doable with a mouse or a finger.

## Generation (GM)

- A source word is decomposed into known prefixes, a root of at least 2 characters and known suffixes, the whole word as root included. A prefix or a suffix isn't decomposed.
- Each decomposition is combined with the translations of each part, one proposal per combination: complete existing translations first, then by number of translated parts, pure generation last.
- A part without translation gets a generated word, deterministically from its normalized form: open syllables, soft consonants, 2 or 3 syllables for a root, 1 (sometimes 2) for an affix. A word already taken by a conlang word of the same kind gives a variant.
- Applying a proposal creates the missing words and links. With several parts, the source word is also linked to the concatenation of the conlang parts, stored as a root; when that root already translates other source words, the proposal flags them as homonyms.

## Saved texts and notes

- From the translation page, « Mémoriser le texte » (save the text) stores the typed text, its language and an optional note, without the chosen translations. Reopened, the text is read again with the dictionary of the moment.
- The « Textes » page lists the texts (start of the text, note, language, date), the last saved first. Its field keeps the texts whose content or note contains what's typed, ignoring case and accents, as the dictionary's filter does; the start of the text is shown, even when the match is further. Opening a text loads it in the translation page (`/?text=<id>&lang=<language>`); « Enregistrer » (save) updates the opened text, « Mémoriser comme nouveau » (save as new) creates another one, which becomes the opened text. Inverting the direction keeps the opened text. Deleting a text asks for confirmation.
- A translation carries an optional private note, edited from the word's sheet.

## v1 import

Each user exports their dictionary from v1 (`v1.1.0`), then imports it once logged in, from the Dictionary page. The format is versioned, being the contract between both versions:

```json
{
  "format": "hushtongue-export",
  "version": 1,
  "words": [{ "id": 1, "lang": "source", "text": "mer", "kind": "root" }],
  "translations": [{ "source": 1, "con": 2, "origin": "generated" }]
}
```

- The `id`s only link the translations to the words of the file.
- The import adds what the user's dictionary misses, in a single transaction: a word matches a word of the same language, normalized form and kind, a translation the same pair of words. Importing the same file again changes nothing; importing into a non-empty dictionary merges.

## Data model (Postgres)

- `users`: `id`, `name` (unique), `role` (`gm`/`player`, a single `gm`), `login_token_hash` (null for the GM), `created_at`.
- `sessions`: `token_hash` (key), `user_id`, `expires_at`, `created_at`.
- `words`: `id`, `user_id`, `lang`, `text`, `normalized`, `kind`, `created_at`. Unique on `(user_id, lang, normalized, kind)`, and on `(user_id, id)` for the composite foreign keys.
- `translations`: `id`, `user_id`, `source_word_id`, `con_word_id` (unique pair), `origin` (`manual`/`generated`), `note` (nullable), `created_at`. The composite foreign keys `(user_id, source_word_id)` and `(user_id, con_word_id)` to `words (user_id, id)` forbid a link between the words of two users.
- `texts`: `id`, `user_id`, `lang`, `content`, `note` (nullable), `normalized` (generated: the content and the note on separate lines, through `fold_text`, for the search), `created_at`, `updated_at`.
- Deleting a user deletes their data (`ON DELETE CASCADE`).
- Indexes: each query has its own, including those by `user_id` alone and those of the cascades.
- `pg_trgm`, with a trigram GIN index on `words.normalized`, for the dictionary filter (`normalized LIKE '%…%'`) and the suggestions. The extension is trusted: the database owner creates it in a migration, without superuser.
- `unaccent`, trusted too, for `fold_text`: the SQL function folding the case, the accents, the apostrophes and the hyphens of the saved texts and of their search, immutable as a generated column requires. It is close to `Normalize` without being the same, so the search folds both sides with it. The texts' search is a `strpos`, without the wildcards of LIKE to escape, and has no trigram index: `texts_user_id` keeps it to the user's texts, and with 500 texts of 100 words it takes under 0.3 ms; the planner ignores a trigram index on them unless the search is rare.
- goose migrations (`pressly/goose`, `Provider` API): SQL files embedded in the binary, applied at startup under a Postgres advisory lock, so that simultaneous startups don't replay one. "Up" migrations only: a mistake is fixed by a new migration.

## Isolation between users

- The user is an explicit parameter of each call to the store and the services, after the `context.Context` (`Word(ctx, userID, id)`, `composer.Propose(ctx, userID, wordID)`…). The server takes it from the session.
- Every SQL query filters by `user_id`, those by id included: another user's id is treated as missing (`storage.ErrNotFound`, `404`) The one exception reads every player's dictionary for the GM: `LookupPlayersRoots`, behind a GM route.
- Required tests: for each method taking an id, a user can neither read nor modify another user's word, translation or text.

## API

JSON under `/api`, authenticated by the session cookie: `401` without a session, `403` for a GM function called by a player, `404` for another user's id. No cache on the server: each request reads the database.

- Errors: `{"error": "<stable code>", "message": "<English text, for developers>"}`. The front reacts to the code and words it in the interface's language. One code per reaction or wording of the front, not per kind of data: `already_exists` (409) for a taken player name as for a word already there; a code of its own for each refusal a user can cause (`word_required`, `player_name_required`, `stale_proposal`, `invalid_import_file`); `invalid_request` (400) for a refused request only a bug of the front sends. `details`, absent by default, holds the data the front needs: a word colliding with another of the same language, normalized form and kind (addition, renaming, kind change) gives `"details": {"existing_id": <id>}`, to offer a merge on renaming and a link to the existing word otherwise.
- Limits: read, write and idle timeouts; request body limited to 10 MB, the size the import needs.
- Health, without session: `GET /api/health/live` answers as soon as the server runs, without looking at the database, which a restart wouldn't fix; `GET /api/health/ready` answers `200` when the database answers a ping within 2 s, `503` otherwise.
- Auth: `POST /api/login`, `POST /api/login/link` (`{"token"}`), `POST /api/logout`, `GET /api/me` (name, role).
- Settings: `GET /api/settings`, without session for the login page: the labels of the languages and the default theme (`HUSHTONGUE_DEFAULT_THEME`).
- Players (GM): `GET/POST /api/players`, `POST /api/players/{id}/login-link` (regenerates the link and returns it, once), `DELETE /api/players/{id}`.
- Words: `GET /api/words?lang=&search=&page=` (alphabetical order of the normalized form, optional `search` ignoring case and accents, pages of 50; `{"words", "total", "pages"}`, the count and the page sent together with `pgx.Batch`), `POST /api/words` (a root), `GET /api/words/{id}` (the sheet, with the translations' origin and note), `DELETE /api/words/{id}`, `PUT /api/words/{id}/text` (renames), `PUT /api/words/{id}/kind` (GM), `POST /api/words/{id}/merge` (`{"into"}`). Each modifiable field of a word has its own `PUT` route, as their rules differ: the kind change thus keeps its role check on the route. An action doing more than changing a field, like the merge, is a `POST`.
- Translations: `POST /api/words/{id}/translations`, with `{"word_id"}` for an existing word or `{"text"}` for the root of the other language spelled so, created when missing; `PUT /api/translations/{id}/note` (`{"note"}`, an empty note removes it); `DELETE /api/translations/{id}`. Each translation tells whether its word is a symbol, to glue to the previous token.
- Generation (GM): `GET /api/words/{id}/translation-proposals` returns `{"proposals": [{"parts": [{"kind", "source": {"id", "text"}, "con": {"id", "text"}}], "homonyms": [...]}]}`, the best first, without `id` for a word not stored yet; a conlang word gives an `invalid_request`. `POST /api/words/{id}/translation-proposals/apply` receives `{"parts"}` as listed: generation being deterministic, the server computes the proposals again and refuses parts that no longer make one.
- Players' vocabulary (GM): `QUERY /api/players/vocabulary` receives `{"words"}`, con words, and returns `{"players": [{"id", "name", "translated", "untranslated", "unknown"}]}`: for each player, in creation order, the words they noted with a translation, without one, and those missing from their dictionary, as con roots. A word is listed once per normalized form, spelled as first sent, in the order sent.
- Translation: `QUERY /api/tokens` (`{"lang", "text"}`) returns the tokens, each with the whitespace before it, its status, its root (`root_id`) and its translations, read in one query (`normalized = ANY($1)`). `QUERY` (RFC 10008) is the safe method with a body: the reverse proxy must let it through (Traefik 3.8 and later). `GET /api/suggestions?lang=&search=` returns `{"suggestions": [{"text", "parts"}], "more"}`, `text` being the completion and `parts` the texts of its words, one for a root alone; it lowers the `pg_trgm` threshold to 0.3: at 0.6, a single letter finds nothing.
- Texts: `GET/POST /api/texts`, `GET/PUT/DELETE /api/texts/{id}`. `POST` and `PUT` receive `{"lang", "content", "note"}`; `PUT` replaces the whole text, its fields having no rules of their own. An unknown language or an empty content give an `invalid_request`. A text is returned as `{"id", "lang", "content", "note", "created_at", "updated_at"}`; `GET /api/texts?search=` returns `{"texts"}`, the last saved first, filtered by the optional `search`.
- Import: `POST /api/import`, `{"file": "<export file in base64>"}`, in JSON like every modifying request. The file stays an opaque document, read with its own validation (`format`, `version`, words and translations), and the envelope can take options later. The response counts what the import added: `{"words_added", "translations_added"}`.

## Back end

- Standard library for HTTP (`net/http`, pattern routing, `encoding/json/v2`), `pgx/v5` for Postgres.
- `internal/config` reads the environment variables and refuses to start, listing every missing or invalid variable. JSON logs on the standard output; graceful shutdown on SIGINT and SIGTERM.
- `internal/server`: one route table (`server.go`) with each route's middleware; one subpackage per feature (`auth`, `players`, `health`, `settings`, `words`, `translations`, `proposals`, `translate`, `texts`, `dictimport`, `import` being reserved in Go); `httpapi` for what they share (JSON, error format, `PathID`, the request's user); `middleware` for the middlewares (404/405 in JSON and `Content-Type` check, cross-origin protection, `RequireSession`, `RequireGM`); `frontend` to serve the front.
  - Middlewares have the `func(http.Handler) http.Handler` shape. `RequireSession` puts the user in the context; `httpapi.User` reads it and panics without one, a route without `RequireSession` being a wiring bug.
  - Each feature has a `Handlers` struct created by `New`, whose methods are the handlers. Its dependencies are interfaces of the package, reduced to the methods it calls (`players.Store`…); `server.New` passes them the `*postgres.Store`, which checks at compile time that it satisfies them.
  - Thin handlers: read the request, call the store or the service, write the response.
  - The services return sentinel errors. A handler first handles the errors of its own feature, then passes the others to `httpapi.WriteServiceError`: `404` for `storage.ErrNotFound`, `409 already_exists` for an error wrapping `storage.ErrConflict`, `500` otherwise.
- `internal/services`: the business logic (`composer` for the generation, `generator`, `suggester` for the suggestions, `tokens` for the split) and `storage`, the model and its Postgres implementation.
- Tests in two layers: each feature on small handwritten fakes; `internal/server` on Postgres through the route table, for the wiring (sessions, GM routes, CSRF, 404/405) and the complete flows. The Postgres tests start a throwaway container per package (testcontainers), each test in its own schema; `go test -short` skips them, and without `-short`, a missing Docker makes them fail rather than skip.

## Front end

- React, TypeScript 7, Vite, Tailwind CSS 4, without component library. Interface in French and English.
- Texts of the interface in `src/i18n/`, one file per language, without i18n library: `fr.tsx` sets the shape, `en.tsx` is typed by it, so a missing text doesn't compile. A text with values is a function, a text around a link or a bold name takes it as a `ReactNode`. Pages read them with `useMessages()`; the API errors, made outside React, in the language shown last.
- Language shown: the one picked with the flag next to the theme, remembered on the browser (`localStorage`), else the first of the browser's languages the interface speaks, else French. The flag, drawn in SVG, shows the language shown and opens the list of the languages, each with its flag and its own name; a native `<select>` can't show the flags. It is also on the login pages. The labels of the conlang and of the source language stay those of the instance.
- React Router in declarative mode, used only for navigation; the route table is in `src/routes.tsx`. Each page reads and writes its data with two handwritten hooks, in `src/lib/`:
  - `useResource(load, key)` reads a datum: `data` (absent until the first read), `error`, `reload()`. The read starts again when `key` changes, the previous one cancelled, and the old data kept during the new read, so that a filter doesn't make the page flicker.
  - `useAction(send)` sends a write: `run(...)` tells whether it succeeded; `pending`, `error` (the API's error, with its `details`), `result`, `reset()`.
  - After a write, the page calls the `reload()` of the data it changed; a write that changes page navigates by itself. A `401` clears the session.
- No data library or cache: a small handwritten helper is preferred to a library with hidden behavior. Only the debounce of the searches is left to `use-debounce`.
- `SettingsProvider` and `SessionProvider` read once, when the app opens, the settings and the logged in user (`useSettings`, `useSession`). `RequireSession` and `RequireGM`, route components, send to the login page or home; the server stays the only judge of the rights.
- What depends on the URL (language, search, page, opened text) is read with `useParams` and `useSearchParams`; the typed text stays in the page. Forms are native `<form onSubmit>`, so that Enter submits. A new page opens at the top; a replaced URL, like a filter, keeps the scroll.
- Layout of `web/src`:
  - `api/`: the API calls and their types, one call per function, with `fetch`;
  - `services/`: the business logic shared between pages (`addOrFindWord`, which adds a root or finds the existing one);
  - `pages/`: one folder per page, with the page, a `.ts` file for its testable logic and its components in `components/`, one per file;
  - `components/`: layout, providers, route guards, shared components.
- `undefined` for an optional field or data not arrived yet; `null` for a deliberate "nothing" (no token being added, no session).
- Tools: pnpm (pinned version, exact dependencies, `--frozen-lockfile` in CI), `tsc`, oxlint and oxfmt (pinned version, still in beta; ESLint and Prettier are set aside, typescript-eslint not supporting TypeScript 7). Vitest for the pure logic, and for the data hooks and the route guards with `@testing-library/react` on `happy-dom`; no tests of whole pages nor end-to-end tests.

## Repository, build and deployment

```
hushtongue/
├── go.mod              # single Go module, with `ignore ./web/node_modules`
├── Dockerfile
├── compose.yaml        # whole service: Postgres and the built image
├── compose.dev.yaml    # dev: Postgres alone
├── Makefile            # dev, check and build shortcuts
├── cmd/server/         # reads the config, opens Postgres, runs the server
├── internal/
│   ├── config/
│   ├── server/         # route table, one package per feature
│   └── services/       # business logic, storage and its Postgres implementation
└── web/                # React app, and the Go package embedding it
```

- The Go package `web` exposes the built front as an `fs.FS`. Only the Dockerfile and `make build` build with `-tags embed`; without the tag, the binary serves a "front not built" page, and `go build`, `go test` and golangci-lint work without Node.
- `ignore ./web/node_modules` in `go.mod`: some npm packages hold `.go` files, which would break `go build ./...`.
- The server serves the front's files, and `index.html` for any path outside `/api`. The files of `assets/`, named after the hash of their content, are cached for good.
- In dev: `make db` runs Postgres alone, `make run` the Go server, `make web-dev` Vite's dev server, which forwards `/api` to the Go server. The dev credentials come from a `.env` ignored by git, which `make` copies from `.env.example`. Both Compose files have distinct project names, so as not to share the database.
- A Makefile rather than a Taskfile: `make` is already installed everywhere. It stays a thin layer over the commands of the README and the CI, compatible with macOS's GNU Make 3.81.
- Three-stage Dockerfile: front build, Go build, distroless image with the binary alone. HTTPS is the reverse proxy's job. The image having neither `curl` nor `wget`, the `hushtongue healthcheck` subcommand calls `/api/health/ready` for its `HEALTHCHECK`.
- CI on each push: Go tests (Postgres included) and golangci-lint; the front's typecheck, lint, format, tests and build.
- Release: on each `v2.*` tag, the workflow runs the CI again, publishes the image to `ghcr.io/wolf29f/hushtongue` (linux/amd64, tagged `2.0.0`, `2.0`, `2` and `latest`; a prerelease only by its version) and creates the GitHub release. v1 keeps its workflow on the `v1` branch.
- Environment variables:

| Variable | Required | Default |
| --- | --- | --- |
| `DATABASE_URL` | yes | |
| `HUSHTONGUE_GM_PASSWORD` | yes | |
| `HUSHTONGUE_GM_USERNAME` | no | `mj` |
| `HUSHTONGUE_PUBLIC_URL` | no | deduced from the request (`Host`, `X-Forwarded-Proto`) |
| `HUSHTONGUE_ADDR` | no | `:8080` |
| `HUSHTONGUE_SOURCE_LANG_LABEL` | no | `Français` |
| `HUSHTONGUE_CON_LANG_LABEL` | no | `conLang` |

## Future ideas

- Better UX and UI.
- An optional title for a saved text.
- French space before `?`, `!`, `:` and `;` in the translated text.
- Several server instances: move the login's attempt limit to Postgres.
