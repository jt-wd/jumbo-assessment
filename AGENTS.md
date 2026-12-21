## Commands

- **Lint:** `npm run lint` (auto-fix with `npm run lint:fix`)
- **Unit tests:** `npm run test:unit` (Vitest; tests are co-located with source in `app/` — `*.unit.spec.ts` for plain unit tests, `*.nuxt.spec.ts` for Nuxt-environment component tests)
- **End-to-end tests:** `npm run test:e2e` (Playwright, tests in `e2e/`; run `npx playwright install chromium` once per machine first)

## Agent skills

### Issue tracker

Issues and specs live as markdown files under `.scratch/<feature-slug>/` in this repo. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary, label string equal to role name. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
