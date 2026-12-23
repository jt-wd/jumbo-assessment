## Commands

- **Lint:** `npm run lint` (auto-fix with `npm run lint:fix`)
- **Typecheck:** `npm run typecheck` (`nuxt typecheck`, powered by `vue-tsc`)
- **Unit tests:** `npm run test:unit` (Vitest; tests are co-located with source in `app/` — `*.unit.spec.ts` for plain unit tests, `*.nuxt.spec.ts` for Nuxt-environment component tests)
- **End-to-end tests:** `npm run test:e2e` (Playwright, tests in `e2e/`; run `npx playwright install chromium` once per machine first)

## Vue & Nuxt conventions

Any Vue or Nuxt code must be written idiomatically, following the official Vue 3 and Nuxt 4 conventions:

- Use `<script setup lang="ts">` with the Composition API.
- Rely on Nuxt auto-imports for Vue and Nuxt APIs (`ref`, `computed`, `useFetch`, `useState`, ...) instead of importing them from `vue` or `#imports`.
- Use Nuxt data helpers (`useFetch`, `useAsyncData`, `$fetch`) rather than raw `fetch` in components.
- Follow Nuxt's directory conventions under `app/` (`pages/`, `components/`, `composables/`, `utils/`, `layouts/`, `middleware/`) and use `server/` for API routes — don't invent custom structures.
- Configure the app in `nuxt.config.ts` via `defineNuxtConfig`.

## Agent skills

### Issue tracker

Issues and specs live as markdown files under `.scratch/<feature-slug>/` in this repo. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary, label string equal to role name. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
