# Plan: TypeScript migration

## Status and scope

**Implemented:** nothing yet; the Python bot in `bot/` runs in production.

The current scope moves the Discord bot to TypeScript with identical behaviour, then improves it.
The extended scope adds a character manager, live game sessions and possibly a virtual tabletop.
Phases 0 to 7 are the current scope; E1 to E4 are the extended scope and only start after Phase 6.

| Phase | What | Scope |
|---|---|---|
| 0 | Toolchain and workspace next to the Python code | current |
| 1 | Parity fixtures recorded from the Python bot | current |
| 2 | `@dsabot/rules`: parsers, checks, dice, hit zones | current |
| 3 | `@dsabot/db`: Drizzle schema on the existing tables | current |
| 4 | `apps/dsabot`: the bot adapter and its image | current |
| 5 | Cutover through the nix repository | current |
| 6 | Cleanup: scraper port, Python removed | current |
| 7 | Bot improvements: slash commands, buttons, persisted checks | current |
| E1 | Web foundation: HTTP server, Discord login, routing in nix | extended |
| E2 | Character manager | extended |
| E3 | Live sessions | extended |
| E4 | Tabletop, or an integration with an existing one | extended |

## Principles

- Behaviour first, improvements later: Phases 1 to 5 change no output, so every difference is a bug.
- The rules engine is pure: no Discord, no database, no formatting, no hidden randomness.
  The bot, the web app and the server are adapters around it.
- One image and one process, `ghcr.io/fidge123/dsabot`, because `Fidge123/nix` deploys exactly that (see "Deployment contract").
- Add a dependency in the phase that needs it, not before.
- Every schema change keeps the previous image working until the next release, so reverting the image pin is always a rollback.

## Decisions

### Current scope

| Concern | Choice | Why |
|---|---|---|
| Runtime | Node 26 LTS | Active LTS until 2027, then maintenance into 2029; first-class for discord.js, Docker base images and Dependabot. |
| Language | TypeScript 7.0, `strict` | The native compiler type-checks the whole workspace in seconds. |
| Type checking | `tsc --noEmit` only | tsdown and Vite emit; the compiler only checks, so no tool depends on its JS API. |
| Package manager | pnpm 12 workspaces | Strict dependency isolation keeps `rules` free of Discord and database imports. |
| Internal packages | Source packages: `exports` points at `src/index.ts`, no build step | Vitest, tsdown and Vite read TypeScript directly; nothing to rebuild between packages. |
| Lint and format | Biome 2.6 | One fast tool for both, like ruff today; independent of the TypeScript JS API, which TS 7 changed. |
| Tests | Vitest 5 with `@vitest/coverage-v8` | Native TypeScript and ESM, watch mode, coverage gate like today's 80 %. |
| Property tests | fast-check 4 | Replaces what Hypothesis would have done: invariants of QS, FP and botches over random inputs. |
| Database tests | `@testcontainers/postgresql` on `postgres:18` | Production runs PostgreSQL 18 with `pg_trgm` and arrays, which SQLite cannot test. |
| Discord | discord.js 14 | Full client with gateway, caches, slash commands, buttons and autocomplete; caches are limited to fit 256 MB. |
| ORM | Drizzle ORM 0.45 + drizzle-kit | Schema in TypeScript with inferred row types, generated SQL migrations, raw `sql` for `word_similarity`. |
| Postgres driver | `pg` 8 | Parses the socket URL of `modules/services/dsabot.nix` (tested), Drizzle's most used driver. |
| Bundler | tsdown | Bundles the app into `dist/` so the runtime image needs almost no `node_modules`. |
| Dice parser | Hand-written tokenizer and Pratt parser | Replaces pyparsing in about 100 lines with exactly the old precedence; no dependency. |
| Randomness | `node:crypto` `randomInt` behind an `Rng` interface | Tests inject a scripted sequence instead of patching a global. |
| Logging | `console` | stdout goes to journald through Docker, as today. |
| Git hooks | prek with the existing `.pre-commit-config.yaml` | Same hooks without a Python install; mise installs it from its GitHub releases. |
| Scraper | cheerio, in `tools/regelwiki`, not in the image | An offline job that only fills a table. |

### Extended scope (introduced later)

| Concern | Choice | Phase | Why |
|---|---|---|---|
| Validation | Zod 4 | E1 | One schema for API input, character documents in JSONB and forms. |
| HTTP server | Hono 5 + `@hono/node-server` | E1 | Small, Web-standard, runs in the bot's process; `hc` gives the frontend typed API calls without code generation. |
| WebSockets | `@hono/node-ws` | E3 | Same server and port, so Traefik needs one route. |
| Login | Better Auth 1.7, Discord provider, Drizzle adapter | E1 | Players already have Discord; sessions in Postgres; no LLDAP accounts for them. |
| Frontend | Vite 8, React 19, TanStack Router and Query | E1 | A static SPA that Hono serves from the same image; React has the best PixiJS and drag-and-drop support. |
| Styling | Tailwind CSS 4 with headless components | E1 | Decide in E1; not needed before a UI exists. |
| Forms | TanStack Form with Zod | E2 | Character creation is mostly forms with cross-field validation. |
| Rules data | `@dsabot/data`: versioned JSON validated by Zod | E2 | Talents, spells and AP costs as data, not scraped HTML. |
| End-to-end tests | Playwright | E1 | Login and character flows in a real browser. |
| Structured logging | pino | E1 | Request logs once there is HTTP traffic. |
| Shared state | Yjs + y-protocols | E4 | Map drawings and notes edited by several people at once. |
| Rendering | PixiJS 8 + `@pixi/react` | E4 | WebGL/WebGPU canvas for maps and tokens. |

### Rejected

- **Bun:** faster installs, but discord.js, distroless images and Dependabot are less proven on it, and the speed does not matter at this size.
- **SvelteKit or Next.js:** both want their own server process, which conflicts with one process for bot, API and frontend.
- **Kysely:** more SQL control than Drizzle, but migrations and their types are maintained by hand; Drizzle's one TypeScript schema and generated migrations matter once characters change shape.
  Better Auth depends on Kysely internally, which does not change this: the app uses Better Auth's Drizzle adapter.
- **ESLint with typescript-eslint:** depends on the TypeScript JS API, which TS 7 changed; Biome does not.
- **Separate images for bot and web:** `app-image.yml` accepts one `ghcr.io/fidge123/` image per stack, and `just attested` finds the repository by the image name.

## Target layout

```
package.json              # workspace root: scripts, packageManager, devDependencies
pnpm-workspace.yaml
tsconfig.base.json
biome.json
mise.toml                 # node 26, pnpm 12, prek; tasks stay the entry points
Dockerfile
packages/
  rules/                  # Phase 2: pure rules engine
  db/                     # Phase 3: Drizzle schema, migrations, queries
  data/                   # E2: rules data and its schemas
apps/
  dsabot/                 # Phase 4: the one deployable process
    src/bot/              #   Discord adapter and message formatting
    src/http/             #   E1: Hono API, auth, static files, health
  web/                    # E1: Vite SPA, built into apps/dsabot's image
tools/
  regelwiki/              # Phase 6: scraper
test/fixtures/            # Phase 1: recorded Python behaviour
```

## Deployment contract

`Fidge123/nix` deploys the image through `stacks/dsabot/compose.yaml`, `modules/services/dsabot.nix` and checks it in `tests/test_28_dsabot.py`.
The TypeScript image keeps every point of this contract, so Phase 5 needs no change in the nix repository besides the usual update pull request.

| Contract | Source | TypeScript image |
|---|---|---|
| Image `ghcr.io/fidge123/dsabot`, tag `1.<run>`, attested by `image.yml` from `master` | `app-image.yml`, `just attested` | `image.yml` stays unchanged; only the Dockerfile changes. |
| One `ghcr.io/fidge123/` image in the stack | `app-image.yml` | Bot, and later API and frontend, in one image. |
| Runs as uid 10001 | `test_28_dsabot.py` | `useradd --uid 10001` as today; not the image's `node` user. |
| `read_only`, `cap_drop: ALL`, tmpfs `/tmp` | compose | Nothing written outside `/tmp`. |
| `mem_limit: 256m`, `pids_limit: 64` | compose | `--max-old-space-size=160` and limited discord.js caches; Node uses about a dozen threads. |
| Health check in the image | `Dockerfile`, `test_28` | `node dist/health.js` with the same heartbeat file; slim images have no `wget`. |
| `DATABASE_URL` with `?host=/run/postgresql` | `dsabot.nix` | `pg` resolves it to the socket (tested with `pg-connection-string`). |
| Tables owned by `dsabot`, `pg_trgm` installed | `test_28` | Migrations at startup create both. |
| `DISCORD_TOKEN` from the env file | `dsabot.nix` | Unchanged. |

Further rules for the image:

- Node as PID 1 gets no default signal handlers, so the app handles `SIGTERM` itself: destroy the Discord client, end the pool, exit.
- `TZ=UTC`, because the tables hold naive UTC timestamps.
- The runtime stage is `node:26-slim`, pinned by digest like today, so Dependabot updates it.

Changes in the nix repository come only with E1: Traefik labels, a `healthchecks.dsabot` entry with an HTTP path, a larger `mem_limit`, more tests in `test_28`, and the PLAN.md lines that say the bot has no health URL.

## Phase 0 — Toolchain and workspace

The TypeScript workspace is added next to the Python code; both are checked in CI until Phase 6.

- `mise.toml` adds `node = "26"`, `pnpm = "12"` and prek; tasks get TypeScript variants (`test:ts`, `lint:ts`, `typecheck:ts`).
- `package.json` sets `"type": "module"`, `"packageManager": "pnpm@12.x"` and `engines.node`.
- `tsconfig.base.json`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, `module: "nodenext"`, `allowImportingTsExtensions`, `noEmit`.
  `erasableSyntaxOnly` forbids enums and namespaces, so Node can run any file by type stripping.
- `biome.json` carries over the line width of 127.
- `Validate.yml` gets a TypeScript job: `mise run lint:ts`, `typecheck:ts`, `test:ts`.
- `dependabot.yml` adds the `npm` ecosystem, which covers pnpm lockfiles, grouped like the others.
- `codeql-analysis.yml` adds `javascript-typescript` to the languages.

**Done when:** an empty `packages/rules` with one test passes lint, type check and tests in CI.

## Phase 1 — Parity fixtures

A Python script records what the current bot answers, and the TypeScript tests must reproduce it byte for byte.

- `test/fixtures/record.py` drives `bot.bot.on_message` with the mocks from `test/mocks.py`, as `test_bot.py` does.
- It patches `random.randint` with a scripted sequence and records per case: the messages, the dice consumed, every sent text.
- Cases are sequences, because Retry, Repeat, Force, Schips, Begabung and Unfähig act on the previous check.
- The recorder clears all tables between cases, so notes and Schips are deterministic.
- Inputs:
  - every example in `README.md` and every input in `test/`;
  - generated variants: whitespace, `!` prefix, `d`/`w`/`D`/`W`, chained modifiers, `FP` modifiers, comments with umlauts, invalid inputs;
  - quirks that must survive: `retry`, `repeat` and `force` match anywhere in a message, and handlers run in the order of `bot/bot.py`.
- Output: `test/fixtures/parity.json`, committed.
  Times like "a few moments ago" are recorded as they are, because each case runs within a second.
- The wiki search is excluded, because it needs Postgres with scraped data; Phase 3 tests it against a fixture table.

**Done when:** `parity.json` holds at least 1,000 cases and covers every `create_response` in `bot/`.

## Phase 2 — `@dsabot/rules`

A pure port of `bot/checks/`, `bot/string_math.py`, `bot/dice_roll.py`, `bot/hit_zone.py` and the command parsing in `bot/check.py` and `bot/note.py`.

Structure:

- `parse/`: message text to a command, a discriminated union such as `{ kind: "skillCheck", attributes, fw, modifier, fpModifier, comment, force }`.
- `eval/`: a command and an `Rng` to a result object; no strings.
- `format/de.ts`: a result to the German text the bot sends today; the web app will render results differently.
- `Rng` is `{ int(min: number, max: number): number }`; production wraps `crypto.randomInt`, tests replay the fixture's dice.
- Dice are drawn in Python's order, including the confirmation roll and the rolls of checks that turn out impossible, or replayed fixtures drift.
- Follow-ups (Retry, Schips, …) are pure functions from the previous check state to the next, so the state can be stored anywhere.

Porting rules:

| Python | TypeScript |
|---|---|
| `(?P<name>…)` | `(?<name>…)` |
| `re.VERBOSE` | Patterns rewritten compactly, or built from commented parts |
| `\w` (Unicode) | `[\p{L}\p{N}_]` with the `v` flag, because `\w` in JavaScript is ASCII only |
| `re.IGNORECASE` | `i` together with `v`, so `unfähig` folds correctly |
| `int(x)` on floats | `Math.trunc` |
| `//` on positive numbers | `Math.floor` |
| pyparsing `infix_notation` | Pratt parser with the same five precedence levels and associativity |
| `ParseBaseException`, `ArithmeticError` | A `ParseError` result, never a thrown exception out of the package |

Tests:

- The parity fixtures, through `parse`, `eval` and `format/de`.
- fast-check properties: QS is between 1 and 6 when passed; FP never exceed FW plus the FP modifier; two 20s are a botch; impossible checks show no dice; Retry lowers the modifier by exactly 1.
- Coverage at least 90 %, because this package carries the rules for every later phase.

**Done when:** every parity case that does not touch the database passes.

## Phase 3 — `@dsabot/db`

Drizzle on the tables that Pony created, without changing them.

- Restore a production dump locally (`docs/runbooks/restore-database.md` in the nix repository) and run `drizzle-kit pull` to get the exact table names, column types and the `int[]`/`text[]` arrays.
- Tables: `channel`, `note`, `statistic`, `regelwiki`, `regelwikibackup`, with whatever spelling the introspection shows.
- Migration `0000` is the generated SQL, edited to `CREATE TABLE IF NOT EXISTS` plus `CREATE EXTENSION IF NOT EXISTS pg_trgm`.
  On production it does nothing and is recorded as applied; on a fresh database, such as the nix CI server, it creates everything.
- `migrate()` from `drizzle-orm/node-postgres/migrator` runs at startup, so the image needs no drizzle-kit.
- Queries mirror the Python modules: channel allowlist, notes with the `(key, server)` key, statistics capped at 2,000 rows, wiki search with `word_similarity`.
- The body search passes the search term to `regexp_replace` as a regular expression, as Python does today; it is escaped only in Phase 7, so parity holds.
- Tests run against `postgres:18` through Testcontainers, with a small fixture `regelwiki` table for the search.

**Done when:** every parity case passes with the database, and a test asserts that a migrated fresh database equals the introspected production schema.

## Phase 4 — `apps/dsabot`

The Discord adapter and the image.

- `src/bot/client.ts`: discord.js `Client` with the intents `Guilds`, `GuildMessages`, `MessageContent`, as today.
- Caches limited with `Options.cacheWithLimits` and sweepers; the bot only needs the message it answers.
- `on_message` order, the SUMMON/BEGONE allowlist, `help` and the owner's `DIE` stay identical.
- The last check per user stays in memory, keyed by user ID, as Python's `hash(author)` does.
- `src/health.ts`: the heartbeat file of `bot/health.py`, same path variable and age limit.
- `src/main.ts`: migrations, then login; `SIGTERM` and `SIGINT` shut down cleanly; without `DISCORD_TOKEN` it exits with the same message.
- Adapter tests with fake message objects, like `test/mocks.py`, replay the parity fixtures through the real dispatch.
- Dockerfile:
  - Build stage `node:26-slim`: install the pnpm version from `packageManager`, `pnpm install --frozen-lockfile`, `tsdown` bundles `apps/dsabot` with the workspace packages inlined.
  - Runtime stage `node:26-slim`: `dist/`, the migration SQL, and only the dependencies that resist bundling, via `pnpm deploy --prod`.
  - `USER 10001`, `HEALTHCHECK CMD ["node", "dist/health.js"]`, `CMD ["node", "--enable-source-maps", "--max-old-space-size=160", "dist/main.js"]`.
- `Validate.yml` gets an image job: build, then `docker run --read-only --cap-drop ALL --tmpfs /tmp` without a token must exit with the token message.
  This is the check PLAN.md in the nix repository asks every app image to pass.

**Done when:** the bundled bot, started against a local Postgres with the test bot's token, answers the README examples, and memory at rest stays under 100 MB.

## Phase 5 — Cutover

Python and TypeScript cannot run side by side, because two bots with the same token both answer.

1. Merge the Dockerfile switch to `master`.
   `image.yml` publishes `1.<n>` and the `notify` job opens `update/dsabot` in the nix repository.
2. `test.yml` there runs `test_28_dsabot.py` against the new image on a fresh server with the test bot's token.
3. The user merges; `deploy.yml` takes a pre-deploy dump and deploys.
4. On production: `docker logs` shows the login; a few rolls, a note and `stats` answer in a test channel; `\dt` shows no new tables besides `__drizzle_migrations` in schema `drizzle`.
5. Rollback is a revert of the pin, which works because Phase 3 left the tables unchanged.

**Done when:** the TypeScript bot has run in production for a week without a rollback.

## Phase 6 — Cleanup

- Port `regelwiki/` to `tools/regelwiki` with cheerio and the built-in `fetch`; it writes the same tables through `@dsabot/db`.
- Delete `bot/`, `test/`, `regelwiki/`, `pyproject.toml`, `uv.lock` and the Python parts of `mise.toml`, `Validate.yml`, `dependabot.yml` and `codeql-analysis.yml`.
- Keep `test/fixtures/parity.json` as a regression suite; delete the recorder.
- Update `README.md` for the new development commands.

**Done when:** the repository has one toolchain, and CI and the image build pass.

## Phase 7 — Bot improvements

The first changes in behaviour; the parity fixtures are updated deliberately in the same pull request.

- Persist the last check per user in a `pending_check` table as JSONB, so Retry, Schips and buttons survive restarts.
- Slash commands next to the text commands: `/probe`, `/w` (dice), `/notiz`, `/wiki` with autocomplete from `regelwiki` titles, `/stats`, `/trefferzone`.
- Buttons under each check result for Retry, Repeat, Force and Schips; Begabung and Schips choices through a select menu.
- Commands registered at startup with a bulk overwrite, which is idempotent; the CI test bot registers its own.
- Escape the wiki body search term, which today is passed as a regular expression.
- Keep text commands, because typing `12,12,14 @ 4` is faster than a form; the `MessageContent` intent stays.

**Done when:** each new command has adapter tests, and the README documents it.

## Phase E1 — Web foundation

The process gains an HTTP server; nothing about characters yet.

- Hono 5 in `apps/dsabot/src/http`, on one port, serving `/api`, `/auth` and the built SPA from `apps/web`.
- Better Auth with Discord as the only provider; its tables come through a Drizzle migration.
- A Discord login links the web user to the Discord user ID the bot already sees.
- `/health` reports the gateway connection and the database; it replaces the heartbeat file, and the Docker health check calls it with `fetch` from `node dist/health.js`.
- Zod for all API input; Hono's `hc` client in the SPA.
- `apps/web`: Vite, React, TanStack Router and Query, Tailwind; it replaces the command builder in `docs/`, whose GitHub Pages site then redirects.
- pino for request logs; Playwright for the login flow.
- Nix repository, as one plan step there: Traefik labels for a `dsa.` host, `healthchecks.dsabot` with `/health`, `mem_limit` around 512m, tests for the route and the login redirect.
  No `authelia@file` middleware, because players authenticate with Discord.

## Phase E2 — Character manager

- Gate: check Ulisses' fan content terms for publishing rules data before building on it.
- `@dsabot/data`: talents with attribute triples, spells and liturgies, advantages, AP cost tables; JSON files validated by Zod and versioned with the data.
- `@dsabot/rules` gains character rules: derived values (LeP, AsP, KaP, Seelenkraft, Zähigkeit, …), AP cost of every raise, prerequisites.
  The browser and the server run the same functions; the server's result is authoritative.
- Storage: a relational core (`character`: owner, name, campaign) and a JSONB document validated by Zod, plus a revision table so every change can be undone.
- The bot uses the active character: `/probe Klettern` fills in attributes, FW and modifiers; autocomplete lists the character's talents.
- Possibly an import of Optolith's character export, if its format allows.

## Phase E3 — Live sessions

- A campaign has members and a session; a session is an append-only event log in Postgres: rolls, LeP and AsP changes, notes.
- WebSockets through `@hono/node-ws`; one process, so subscribers live in memory without Postgres `LISTEN/NOTIFY`.
- Rolls in Discord appear in the web session and the other way round, both through `@dsabot/rules`.

## Phase E4 — Tabletop

- Gate: compare building one against integrating with an existing tabletop (Foundry VTT's DSA5 system, an Owlbear Rodeo extension) on top of the E2 and E3 APIs.
- If built: PixiJS for the map, tokens and fog of war; Yjs documents for drawings, stored in Postgres.
- Uploaded maps and tokens need a writable volume in the nix stack, which the backup module must include, because the container's root file system is read-only.

## Dependencies by phase

| Package | Version | Kind | Phase |
|---|---|---|---|
| `discord.js` | 14.28 | runtime | 4 |
| `drizzle-orm` | 0.45 | runtime | 3 |
| `pg` | 8.23 | runtime | 3 |
| `typescript` | 7.0 | dev | 0 |
| `@types/node` | 26 | dev | 0 |
| `@biomejs/biome` | 2.6 | dev | 0 |
| `vitest`, `@vitest/coverage-v8` | 5.1 | dev | 0 |
| `fast-check` | 4.11 | dev | 2 |
| `drizzle-kit` | 0.31 | dev | 3 |
| `@types/pg` | 8.23 | dev | 3 |
| `@testcontainers/postgresql` | 12.2 | dev | 3 |
| `tsdown` | 0.23 | dev | 4 |
| `cheerio` | 1.2 | tool | 6 |
| `zod` | 4.6 | runtime | E1 |
| `hono`, `@hono/node-server` | 5.0, 2.1 | runtime | E1 |
| `better-auth` | 1.7 | runtime | E1 |
| `pino` | 10.4 | runtime | E1 |
| `vite`, `react`, `@tanstack/react-router`, `@tanstack/react-query` | 8.4, 19.3, 1.171, 5.108 | web | E1 |
| `tailwindcss` | 4.3 | web | E1 |
| `@playwright/test` | 1.66 | dev | E1 |
| `@tanstack/react-form` | 1.33 | web | E2 |
| `@hono/node-ws` | 1.3 | runtime | E3 |
| `pixi.js`, `@pixi/react` | 8.23, 9.0 | web | E4 |
| `yjs`, `y-protocols` | 13.6, 1.0 | runtime and web | E4 |

The current scope needs three runtime dependencies, where the Python bot has nine.
`rapidfuzz` in `pyproject.toml` is unused and can go today.

## Risks

- **Silent parity breaks:** regular expressions and number handling differ between Python and JavaScript without errors; Phase 1's fixtures are the safeguard.
- **Pony's table names:** unknown until Phase 3 introspects a dump; the schema must match them exactly.
- **Drizzle 1.0:** 1.0 has been a release candidate since April 2026 (rc.6 in November) and changes the API.
  Phase 3 starts on 1.0 if it is stable by then; otherwise on 0.45, with one migration of the `db` package later.
- **Dependabot and pnpm 12:** Dependabot has lagged behind new pnpm lockfile formats before; check its first run in Phase 0.
- **TS 7 tooling:** tools that rely on the TypeScript JS API may not support 7 yet; Biome, tsdown, Vite and Vitest do not depend on it for type checking.
- **Rules data licensing:** decides whether E2 can ship rules text and numbers publicly.
