# Jumbo Assessment

A [Nuxt 4](https://nuxt.com) application. This project uses npm.

## Prerequisites

- Node.js `^22.21.0` or `^24.11.0` or `>=26.0.0` (Nuxt 4.7 requires this; older 22.x versions work but emit a warning)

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

Tests are co-located with the code inside `app/`:

- `*.unit.spec.ts` — plain unit tests (Node environment)
- `*.nuxt.spec.ts` — component tests in the Nuxt environment (e.g. `mountSuspended`), e.g. `app/app.nuxt.spec.ts`

## End-to-End Tests

Tests are written with [Playwright](https://playwright.dev) and [`@nuxt/test-utils`](https://nuxt.com/docs/4.x/getting-started/testing). Before running the suite for the first time, install the Chromium browser binary (it is cached outside the repo, so it is not installed by `npm install`):

```bash
npx playwright install chromium
```

Then run the tests:

```bash
npm run test:e2e
```

- Test files live in `e2e/` (currently `e2e/home.spec.ts`).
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

- `docs/agents/` — conventions consumed by engineering skills (issue tracker, triage labels, domain docs). See `AGENTS.md`.
