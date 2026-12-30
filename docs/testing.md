# Testing

Vitest runs colocated TypeScript tests through [vite.config.ts](../vite.config.ts). Most tests exercise helpers with mocked browser, map, or Convex dependencies. Playwright runs browser tests separately against a dedicated Convex development deployment.

## Commands

```bash
bun run test
bun run test:watch
bun run check
```

Run a focused suite by passing a path:

```bash
bun run test src/convex/helpers/objectWriter.test.ts
```

`check` runs SvelteKit type generation and `svelte-check`. It does not run tests. Builds run automatically; do not invoke the build command directly.

## Agent development

Run these commands from the repository root after installing dependencies. For the issue workflow itself, run `node --test .github/agent/*.test.mjs` to check approvals, credential selection and patch handling without service access.

- `bun run agent:check` checks local settings, contacts Convex, verifies the webhook setting and active test user records, looks up the six sample objects and waits for Typesense health. It makes no writes. Run the browser tests to exercise real sign-in, search and Maps.
- `bun run agent:dev` starts Vite on `http://localhost:5174` with frontend hot reload and PostHog disabled. The server uses the deployed backend. Stop it with Ctrl+C.
- `bun run agent:deploy` type-checks and pushes the checkout's Convex functions, schema and indexes once. Run it after backend edits, before testing. It does not start a watcher or build the frontend.
- `bun run agent:seed` adds [missing samples](#agent-data).
- `bun run agent:reset` discards edits to those six samples and recreates any that are missing.

Use owner-only files in `~/.config/radioatelier/agent/`. The agent commands work without `.env.local`. When present, its Convex target is checked to prevent accidental reuse.

- `convex.env` supplies `PUBLIC_CONVEX_URL` and the matching development `CONVEX_DEPLOY_KEY`. Only the URL is passed to the frontend.
- `clerk.env` supplies the development `PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY`, plus `CLERK_ALICE_EMAIL`, `CLERK_ALICE_PASSWORD`, `CLERK_ALICE_USER_ID` and the equivalent `CLERK_BOB_*` entries. The server key is shared with the development Clerk instance. Keep the two copies in sync when rotating it.
- `maps.env` supplies `PUBLIC_GOOGLE_MAPS_API_KEY` and `PUBLIC_GOOGLE_MAPS_MAP_ID` for [live Maps](#live-google-maps). The mocked browser tests can run without this file.

On a new dedicated deployment, set `AGENT_SEED_USERS` to the comma-separated Clerk user IDs in Alice, Bob order before running `agent:deploy`. Both deployment and seeding check this value against `clerk.env`. Leave it unset elsewhere.

After deploying the functions, add a separate [Clerk webhook](environment.md#authentication) for the agent's Convex site URL. Store that endpoint's signing secret in `CLERK_WEBHOOK_SECRET` on the agent deployment. For existing accounts, replay their latest user events to this endpoint or trigger a profile update. Check successful deliveries in Clerk, configure the other [backend services](environment.md#convex-deployment), then seed and run the checks.

## Agent data

Run `bun run agent:seed` from the repository root to add six fictional archive objects near Puerta del Sol in Madrid. You can run it again after deleting a sample. It preserves edits, approvals and other data. It does not reset the database. The backend function refuses to run unless `CLERK_JWT_ISSUER_DOMAIN` is a development Clerk domain (`*.clerk.accounts.dev`), so it cannot seed production.

Run `bun run agent:reset` to restore the six aliases below in one Convex transaction. Existing objects keep their IDs. The reset restores fields, locations, galleries, review status, and Alice's and Bob's tags and visits on these objects. It leaves other objects, user settings and shared taxonomy edits alone. It stops if an alias belongs to an unexpected owner. Search updates run asynchronously.

The initial fixtures have stable share links. Open them against the agent frontend, for example `/object/seed-sol`.

| Share ID        | Owner | Initial state                                                     |
| --------------- | ----- | ----------------------------------------------------------------- |
| `seed-sol`      | Alice | Public sign, visited by Alice                                     |
| `seed-plaza`    | Bob   | Public mosaic, visited by Bob                                     |
| `seed-cine`     | Alice | Public sign marked removed                                        |
| `seed-taller`   | Alice | Private plaque                                                    |
| `seed-libreria` | Bob   | Private sign                                                      |
| `seed-radio`    | Bob   | Private plaque awaiting review with the repository's sample image |

Each user has personal tags and visits on the public objects. Alice sees four markers and Bob sees five. Private objects remain readable by direct link under the app's sharing rules.

The agent deployment uses the `radioatelier_agent` collection on the shared development Typesense server. Keep the search and sync keys scoped to this collection. With the original samples, searching the archive for `Мадрид` should return the same four objects for Alice and five for Bob.

The internal mutation checks both test accounts before writing. It skips indexing when Typesense is unconfigured. When a Typesense URL is set, both seed commands check the collection name and wait for the service to wake up before writing. If you connect search later, [backfill the index](search.md).

## Browser tests

Run `bunx playwright install chromium` once after installing dependencies. Use `bun run test:e2e` for headless Chromium or `bun run test:e2e --headed` to watch. Add `--grep Alice` to run the saved-search test.

[Playwright](../playwright.config.ts) reuses the agent frontend on port 5174 or starts and stops its own instance. The fixture checks the agent marker, origin, Convex URL and Clerk publishable key before sign-in. Port 5173 remains available for personal development.

Import `test` and `expect` from [fixtures](../tests/e2e/fixtures.ts). Each test starts signed out. Request the `signIn` fixture and call `await signIn('Alice')` or `await signIn('Bob')` to use the login form. The fixture signs out at teardown. Keep traces and reports private because they can contain credentials.

The [authentication tests](../tests/e2e/auth.spec.ts) use real Clerk and Convex, stub Google Maps and location requests, and check the settings dialog. The saved-search test also requires Alice's seeded `Taller de radios` object in Typesense. It opens and reloads a search URL to verify that results appear without a manual retry. The local agent server blocks the analytics proxy.

### Live Google Maps

The [map test](../tests/e2e/maps.spec.ts) runs when `~/.config/radioatelier/agent/maps.env` contains `PUBLIC_GOOGLE_MAPS_API_KEY`. Restrict this browser key to `http://localhost:5174/*`. Use the same Google Cloud project as the Map ID in `maps.env`. Keep the separate Geocoding and Places key in `GOOGLE_API_KEY` on the agent Convex deployment.

Run `bun run test:e2e maps.spec.ts` to sign in as Alice, click the live map in Madrid and check the reverse-geocoded address without saving an object. This uses Google Maps quota. The test starts with a saved position so it does not depend on the machine's location.

## Find existing coverage

The configured test glob is `src/**/*.{test,spec}.{js,ts}`. Discover current files instead of maintaining a second inventory:

```bash
rg --files src -g '*.test.ts' -g '*.spec.ts' -g '*.test.js' -g '*.spec.js'
```

| Area           | Test locations and focus                                                                                                       |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Map            | `src/lib/services/map/`: viewport selection, marker lifecycle and focus, renderer changes, gestures, GPU picking and animation |
| UI state       | `src/lib/state/` and component helpers: overlay transitions, search pins and area search, keyboard focus, sheet snapping       |
| Object backend | `src/convex/helpers/`: aggregate loading, viewer projection, patch routing, indexing, and taxonomy rewrites                    |
| Notion         | `src/convex/notion.test.ts` and `src/convex/notionSync/`: matching, hashing, snapshots, inbound decisions, and outbound writes |
| Utilities      | Import normalization, sharing, distance, EXIF orientation, and image resizing                                                  |

Tests explicitly import `describe`, `it`, `expect`, and `vi` from `vitest`; the config does not enable global test APIs.

## Add or change tests

Place a test beside the behavior it covers and mock external APIs at the module boundary. Backend helper tests use mock contexts rather than a live deployment. Assert observable behavior, such as writes and scheduled actions, rather than duplicating implementation steps.

Run the relevant suite after a change, then the full test suite and type check as appropriate. `bun run lint` and `bun run format` both rewrite files, so review their diffs.

## Manual checks

Unit tests do not verify real Google Maps rendering, Clerk sessions, or external service credentials. For changes in those areas, check the affected flow in the running app:

- Open a shared object signed out, then sign in and return to it.
- Create, edit, reposition, and delete an object; check its marker and search result.
- Exercise both renderer strategies, including focus, drag, and touch gestures.
- Open and close Street View and move its minimap.
- Import a small CSV containing valid and invalid rows; inspect feedback.
- Follow the [Notion verification checklist](notion-sync.md#verify-sync) for sync changes.
