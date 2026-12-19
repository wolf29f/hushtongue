# hushtongue

A self-hosted web app to build a conlang (constructed language) and use it in a tabletop RPG.

Built for an isolated, ancient, peaceful island people whose language the players learn gradually, in-character, over the course of a campaign. The GM owns the language; each player keeps a personal, partial notebook filled in during play, never synced with the GM's dictionary or the other players' notebooks. Everyone learns the conlang imperfectly, at their own pace, like a second language picked up through play.

## Status

hushtongue v2 is a web app (Go server, React front, Postgres), released as a Docker image from `v2.0.0`. The interface is in French and English: the browser's language by default, switched with the flag next to the theme.

The v1 terminal apps live on the [`v1` branch](https://github.com/wolf29f/hushtongue/tree/v1) and in the [v1 releases](https://github.com/wolf29f/hushtongue/releases). Their « Exporter le dictionnaire » menu entry, from `v1.1.0`, writes the file v2 imports.

## Features

|                                                          | GM  | Player |
| -------------------------------------------------------- | --- | ------ |
| Translate a text, in both directions, word by word       | ✅   | ✅      |
| Suggestions while typing, unknown words highlighted      | ✅   | ✅      |
| Browse, filter and edit the dictionary                   | ✅   | ✅      |
| Private notes on translations                            | ✅   | ✅      |
| Save texts, with a note, and reopen them later           | ✅   | ✅      |
| Import a v1 dictionary                                   | ✅   | ✅      |
| Word kinds (root, prefix, suffix)                        | ✅   | ❌      |
| Translation generation from known affixes and roots      | ✅   | ❌      |
| Player accounts, logged in with a link sent by the GM    | ✅   | ❌      |
| What each player knows of the words of a text            | ✅   | ❌      |

Each user, GM included, has their own dictionary, texts and notes. Both roles default to the language they know the least: the source language for the GM, the conlang for players.

Translation generation decomposes a source word into known prefixes, a root and known suffixes, and proposes a translation for each combination of the parts' existing translations. A part without translation gets a generated word, soft and open-syllabled, always the same for a given source word.

## Themes

The menu offers five themes: Ivoire, the default, Grimoire, Druidic, Arcane and Noël. Their illustrations, icons, textures, palettes and mockups were made with ChatGPT, and Claude Code integrated them into the app. Their fonts come from [Fontsource](https://fontsource.org), under the SIL Open Font License.

## Coming next

- [x] Suggestions aware of prefixes and suffixes, to write compound words more easily.
- [x] Search in the saved texts, in their notes and contents.
- [x] The GM seeing what each player knows of the words of a text.
- [x] A better UX and UI.
- [x] An English interface.
- [x] Known vulnerabilities of the Go dependencies checked in CI with govulncheck, and the dependencies kept up to date by Dependabot, its minor and patch updates merged once the checks pass.
- [x] Security headers on the served pages (`Referrer-Policy`, `frame-ancestors`), and a faster dictionary import.
- [x] Bounded inputs: a page number out of range and an over-long word, name or text refused instead of failing.
- [x] A Docker image for arm64 too, and a CI that checks the build with the embedded front, run once per pull request.

## Running

The image `ghcr.io/wolf29f/hushtongue` holds the server with the front embedded. It needs a Postgres database (with the `pg_trgm` and `unaccent` extensions available, as in the official image), serves HTTP on port 8080 and is meant to run behind a reverse proxy handling HTTPS. It applies its database migrations at startup and creates the GM's account.

```yaml
services:
  db:
    image: postgres:18-alpine
    environment:
      POSTGRES_USER: hushtongue
      POSTGRES_PASSWORD: change-me
      POSTGRES_DB: hushtongue
    volumes:
      - db:/var/lib/postgresql
    restart: unless-stopped

  app:
    image: ghcr.io/wolf29f/hushtongue:2
    environment:
      DATABASE_URL: postgres://hushtongue:change-me@db:5432/hushtongue
      HUSHTONGUE_GM_PASSWORD: change-me-at-least-12-chars
      HUSHTONGUE_PUBLIC_URL: https://hushtongue.example
    depends_on:
      - db
    # Exits when the database isn't ready yet
    restart: unless-stopped

volumes:
  db:
```

| Variable                       | Required | Default                   |
| ------------------------------ | -------- | ------------------------- |
| `DATABASE_URL`                 | yes      |                           |
| `HUSHTONGUE_GM_PASSWORD`       | yes      |                           |
| `HUSHTONGUE_GM_USERNAME`       | no       | `mj`                      |
| `HUSHTONGUE_PUBLIC_URL`        | no       | deduced from each request |
| `HUSHTONGUE_ADDR`              | no       | `:8080`                   |
| `HUSHTONGUE_SOURCE_LANG_LABEL` | no       | `Français`                |
| `HUSHTONGUE_CON_LANG_LABEL`    | no       | `conLang`                 |
| `HUSHTONGUE_DEFAULT_THEME`     | no       | `ivoire`                  |

The GM logs in with `HUSHTONGUE_GM_USERNAME` and `HUSHTONGUE_GM_PASSWORD` (12 characters or more), then creates the players from the Players page; each player logs in with the link the GM sends them. `HUSHTONGUE_PUBLIC_URL` is the address the login links point to. `HUSHTONGUE_DEFAULT_THEME` is the theme shown to whoever hasn't picked one in the menu: `ivoire`, `grimoire`, `druidic`, `arcane` or `noel`.

The reverse proxy must:

- add the client's IP to `X-Forwarded-For`, which the login's rate limit relies on, and be the only way to reach the server;
- let the `QUERY` HTTP method through (Traefik 3.8 or later).

The server runs as a single instance. `GET /api/health/ready` answers when the server and its database do, and the image's `HEALTHCHECK` uses it.

## Development

Development needs Go, Node 26, [pnpm](https://pnpm.io) and Docker. `make help` lists every target.

```sh
make db       # Postgres alone, on localhost:5432
make run      # the Go server on :8080, the GM's password being "dev-password"
make web-dev  # the front's dev server on http://localhost:5173, forwarding /api to the Go server
```

The development credentials come from `.env`, which `make` copies from `.env.example` on its first run.

```sh
make up     # build the image and run the whole service on http://localhost:8080
make build  # build the hushtongue binary, with the front embedded
```

A plain `go build` serves a page saying the front isn't built, so that the Go code builds and tests without Node.

### Tests

```sh
make check            # the Go tests, golangci-lint and the front's checks
go test ./...         # the Go tests, Postgres ones included, in throwaway containers
go test -short ./...  # without Docker, the Postgres tests skipped
```

The Postgres tests need Docker, and fail rather than skip when it isn't running. With [Colima](https://github.com/abiosoft/colima), point testcontainers at its socket:

```sh
export DOCKER_HOST=unix://$HOME/.colima/default/docker.sock
export TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE=/var/run/docker.sock
```

The design and its rules are in [`SPEC-V2.md`](SPEC-V2.md).
