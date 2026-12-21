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

## End-to-End Tests

Tests are written with [Playwright](https://playwright.dev) and [`@nuxt/test-utils`](https://nuxt.com/docs/4.x/getting-started/testing). Before running the suite for the first time, install the Chromium browser binary (it is cached outside the repo, so it is not installed by `npm install`):

```bash
npx playwright install chromium
```

Then run the tests:

```bash
npm run test:e2e
```

- Test files live in `tests/` (currently `tests/home.spec.ts`).
- On failure, Playwright writes traces to `test-results/` and reports to `playwright-report/` (both git-ignored). Run `npx playwright show-report` to view the HTML report.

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

## Project Docs

- `docs/agents/` — conventions consumed by engineering skills (issue tracker, triage labels, domain docs). See `AGENTS.md`.
