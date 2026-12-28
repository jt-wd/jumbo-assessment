# Jumbo Assessment

A [Nuxt 4](https://nuxt.com) store finder with server-side search, autocomplete, pagination and live opening hours. The header switches between Dutch (default) and English. The `i18n_locale` cookie remembers the selection for a year.

The server validates [790 store records](data/jumbo-store-data.json) when it loads the dataset. The homepage shows six stores per page (132 pages before filtering). Search and pagination are shareable through the URL, for example `/?q=Eindhoven&page=2`.

- `GET /api/stores?q=Eindhoven&page=1&perPage=6` filters before pagination. The API defaults to 10 results per page if `perPage` is omitted.
- `GET /api/stores/suggestions?q=Ein` returns up to five suggestions for queries of at least three characters.

## Prerequisites

- Node.js `^22.22.3` or `^24.15.0` or `>=26.0.0` (required by the locked Nuxt 4.7.1 release)

## Setup

Install dependencies:

```bash
npm install
```

## Development Server

Start the development server on `http://localhost:3000`:

```bash
npm run dev
```

## Linting

Linting is provided by the official [`@nuxt/eslint`](https://eslint.nuxt.com) module with a generated flat config (`eslint.config.mjs`):

```bash
npm run lint       # check
npm run lint:fix   # auto-fix
```

## Type Checking

The project is written in TypeScript. Nuxt generates its type config on `npm install` (`nuxt prepare`), and static type checking runs through [`vue-tsc`](https://github.com/vuejs/language-tools):

```bash
npm run typecheck
```

This checks the app, server, shared, and config projects defined in `tsconfig.json` (`nuxt typecheck`).

## Unit Tests

Unit and component tests use [Vitest](https://vitest.dev) with [`@nuxt/test-utils`](https://nuxt.com/docs/4.x/getting-started/testing):

```bash
npm run test:unit
```

Vitest runs two projects:

- `*.unit.spec.ts` or `*.unit.test.ts` — Node tests under `app/`, `server/` and `shared/`.
- `*.nuxt.spec.ts` or `*.nuxt.test.ts` — Nuxt component tests under `app/`, using helpers such as `mountSuspended`.

## End-to-End Tests

Tests are written with [Playwright](https://playwright.dev) and [`@nuxt/test-utils`](https://nuxt.com/docs/4.x/getting-started/testing). Before running the suite for the first time, install the Chromium browser binary (it is cached outside the repo, so it is not installed by `npm install`):

```bash
npx playwright install chromium
```

Then run the tests:

```bash
npm run test:e2e
```

- [Playwright tests](e2e/) cover homepage pagination, store search and language switching in Chromium.
- On failure, Playwright writes traces to `test-results/` and reports to `playwright-report/` (both git-ignored). Run `npx playwright show-report` to view the HTML report.

## Docker

Run the production build in a container with Docker Compose:

```bash
docker compose up --build
```

The app is then available on `http://localhost:3000`. Stop it with `Ctrl+C` (or `docker compose down` to stop and remove the container).

Alternatively, build and run the image directly:

```bash
docker build -t jumbo-assessment .
docker run --rm -p 3000:3000 jumbo-assessment
```

## Production

Build the application for production:

```bash
npm run build
```

Locally preview the production build:

```bash
npm run preview
```

See the [Nuxt deployment documentation](https://nuxt.com/docs/getting-started/deployment) for more information.

## Dependency Overrides

`package.json` pins two transitive dependencies via `overrides` to clear `npm audit` findings in Nuxt's build toolchain:

- `tar` → `8.1.8` (via `nuxt` → `nitropack` → `@vercel/nft` → `@mapbox/node-pre-gyp`, which still declares `^7.4.0`; tar 8 is API-incompatible with node-pre-gyp's unused install/package paths, but works for Nuxt builds)
- `readdir-glob` → `4.0.0` (via `nitropack` → `archiver`, to pick up `minimatch@11`)
- `minimatch` → `11.0.13` and `glob` → `14.0.9` (via `@vue/test-utils` → `js-beautify`)

Re-check these on each Nuxt upgrade and drop them once upstream widens its dependency ranges.

## Project Docs

- [Paginated overview](docs/tickets/overview-component.md), [store cards](docs/tickets/store-card.md) and [store search](docs/tickets/store-search.md) — implemented features and API contracts.
- [Style guide](docs/styleguide.md) — design tokens and usage.
- [Agent conventions](docs/agents/) — issue tracker, triage labels and domain docs. See [AGENTS.md](AGENTS.md).
