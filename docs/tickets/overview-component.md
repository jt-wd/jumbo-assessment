# Paginated overview component

**Status:** Implemented

A reusable, generic, paginated overview component for Nuxt 4, demonstrated on the homepage with a server-paginated Jumbo stores overview. This document is the agreed design from the grilling session.

## Goal

Provide a purely presentational, reusable overview component that:

- receives a set of items and renders each item using a configurable renderer component;
- paginates items, showing `perPage` items per page with a page-number window, previous/next navigation, and ellipsis for gaps;
- supports server-side pagination: the consumer/API provides the current page slice plus the required `total` count;
- keeps all data fetching, API contract validation, URL syncing, and loading/error UX out of the core component, in the consuming layer.

The homepage demonstrates the component via a stores overview backed by `data/jumbo-store-data.json`.

## Architecture

| File | Responsibility |
| --- | --- |
| `app/components/OverviewList.vue` | Reusable generic overview component: pagination, page window, empty/loading state presentation, item rendering. No HTTP, no zod, no store-specific knowledge. |
| `app/components/StoreCard.vue` | Store item renderer. Receives `{ item, index }` and renders the store name, address, website link, and current open status (see `docs/tickets/store-card.md`). |
| `app/composables/useStoreClock.ts` | Shared reactive clock for live store open/closed status, seeded from SSR state and refreshed at minute boundaries. |
| `app/components/StoresOverview.vue` | Demo consumer. Fetches `/api/stores`, validates the response with zod, owns URL sync and loading/error/retry state, renders `OverviewList` with `StoreCard`. |
| `app/pages/index.vue` | Replaces `NuxtWelcome` with `<StoresOverview />`. |
| `shared/schemas/stores.ts` | Shared zod schemas and inferred types for a store and the paginated stores response. Loose objects preserve every raw field. |
| `server/utils/paginate.ts` | Generic query normalization and dataset slicing helper producing the response contract. |
| `server/utils/storeDataset.ts` | Validates the dataset against the shared schema once at module load and exports it to API routes. |
| `server/api/stores.get.ts` | `GET /api/stores?page=&perPage=&q=` endpoint. Applies the optional search filter, then returns a paginated slice. |
| `app/i18n/locales/nl.json` | All visible and accessible UI strings in Dutch, loaded via `@nuxtjs/i18n`. |

`zod` is added to `dependencies`.

## `OverviewList.vue`

### API

Generic SFC: `<script setup lang="ts" generic="T">`.

| Prop / slot | Type | Default | Notes |
| --- | --- | --- | --- |
| `items` | `T[]` | required | Current page slice of items (already paginated by the consumer/API). |
| `perPage` | `number` | `10` | Floored and clamped to `1 … max(1, min(100, total))` (upper bound is the sanitized `total`, capped at 100). |
| `itemComponent` | `Component` | required | A stateful or functional component. Rendered once per item with `item` and `index` props. |
| `page` (`v-model:page`) | `number` | `1` | Current 1-based page. Floored to an integer ≥1 and clamped to `totalPages`. Emits `update:page` when corrected. |
| `total` | `number` | required | Total number of items across all pages. `OverviewList` never slices `items`; it only computes page count and navigation from `total`. |
| `loading` | `boolean` | `false` | Sets `aria-busy` on the list region and disables pagination controls while a page is being fetched. |
| `#empty` slot | slot | fallback text | Rendered instead of items when there are no results. Fallback is the Dutch message "Geen resultaten gevonden". |

### Rendering

- Root list is a semantic `<ul>` / `<li>` with only a minimal reset (no bullets/margins) and vertical spacing using styleguide spacing tokens. Item content styling belongs to the item renderer.
- Each item is rendered via `<component :is="itemComponent" :item="item" :index="index" />`.
- Pagination controls are styled with the Jumbo styleguide tokens (yellow active page, bordered buttons, focus ring, accessible disabled states). Only the controls are styled; the list itself stays layout-neutral.

### Pagination behavior

- `totalPages = Math.max(1, Math.ceil(total / perPage))` (using the sanitized/clamped `perPage`).
- Pagination is always rendered (for visual consistency). When `totalPages === 1` (there is nothing to paginate), show only page number `1`: Prev/Next are hidden entirely, with no other page buttons or ellipsis.
- Page changes clamp the current page to the last valid page whenever `total` or `perPage` shrinks; the correction is emitted through `update:page`.
- Visible page window: at most 7 slots, always including the first page, the last page, the current page, and one sibling on each side; ellipsis entries replace gaps. Examples:
  - `1 2 3`
  - `1 … 4 5 6 … 10`
  - `1 2 … 8 9 10`
- Previous and Next buttons are disabled on the first/last page respectively and while `loading` is true.
- Page buttons carry `aria-current="page"` when active. Prev/Next are icon buttons with accessible labels from `nl.json`. The pager is wrapped in `<nav>` with an accessible label from `nl.json`.

### Empty state

- Shown only when `total === 0`.
- `items.length === 0` while `total > 0` is treated as a transient out-of-range page (the component clamps the page); it must not flash the empty state.

### Runtime checks

Lightweight, dependency-free sanitization so bad props never crash the component:

- Non-array `items` → `[]`.
- `total`: coerced to a finite integer ≥ `items.length`; missing/invalid → `items.length` with a dev warning.
- `perPage`: non-finite → 10; floored; clamped to `1 … max(1, min(100, total))` (with `total === 0`, `perPage` resolves to 1).
- `page`: non-finite/non-positive/fractional → normalized to an integer ≥1; clamped to `totalPages`.
- Invalid props emit `console.warn` in development only.
- Corrections to `page` are emitted via `update:page`; the component never throws.

## i18n

- Every user-visible and accessible string lives in `app/i18n/locales/nl.json` (keys grouped by purpose, e.g. `overview.pagination.previous`, `overview.pagination.next`, `overview.pagination.navLabel`, `overview.empty`, `stores.loading`, `stores.error`, `stores.retry`).
- The file layout follows `@nuxtjs/i18n` conventions (`app/i18n/locales/nl.json`, `restructureDir: 'app/i18n'`, `langDir: 'locales'`).
- Strings are read through `useI18n()` / `t()` from `@nuxtjs/i18n` with `defaultLocale: 'nl'`, `strategy: 'no_prefix'`, and browser-language detection disabled for the single-locale setup.
- Message keys are grouped by purpose: `header.*`, `home.*`, `overview.pagination.*`, `overview.empty`, `stores.*`, `error.*`.

## Server API

### Contract

`GET /api/stores?page=&perPage=`

Response body:

```json
{
  "items": [],
  "total": 806,
  "page": 1,
  "perPage": 6
}
```

### `server/utils/paginate.ts`

Generic over any dataset. Given the event and a dataset array:

- Reads and normalizes `page` and `perPage`.
- `page`: first value if repeated; floored integer; invalid/NaN/non-positive → `1`.
- `perPage`: first value if repeated; floored integer; clamped to `1 … max(1, min(100, dataset.length))`; invalid → `10` before clamping.
- Clamps an out-of-range high `page` to the last valid page (`page = 1` when the dataset is empty).
- Slices the dataset and returns `{ items, total, page, perPage }` with the corrected `page` and `perPage`.

### `server/api/stores.get.ts`

- Imports `data/jumbo-store-data.json` server-side only; Nitro bundles it into the server build so it works in production/Docker without extra file copying. The dataset is never shipped to the client except for the returned page slice.
- Validates the imported `stores` array against the shared store schema once at module load. An invalid dataset raises a server error (500) so a broken contract fails loudly.
- Slices the stores array with `paginate`.

## Validation

Single shared schema module `shared/schemas/stores.ts`:

- `storeSchema`: loose object validating every field the demo renders plus the real dataset's optionality (`websiteURL` optional; opening-hours day objects optional, empty, or partial; scores of facilities/commerce/location fields), while preserving all extra keys so the item renderer receives the complete raw record.
- `storesResponseSchema`: `{ items: storeSchema[], total: non-negative int, page: positive int, perPage: int 1–100 }` (with `perPage` additionally constrained to `max(1, min(100, total))` to match the clamp rule).
- Exported `Store` / `StoresResponse` types inferred from the schemas.

Validation runs in two places:

1. **Server API** validates the source dataset once at module load; invalid dataset → 500.
2. **`StoresOverview`** validates the response it consumes from `/api/stores` during SSR and on client refetches; invalid payload → error state with retry.

`OverviewList` does not use zod; it only performs the lightweight runtime checks described above.

## `StoresOverview.vue`

- Fetches `/api/stores` with `useFetch`, passing reactive `page` and `perPage: 6`.
- Validates the response with `storesResponseSchema`; a validation failure is handled like a failed request.
- Passes `items`, `total`, `perPage`, `loading`, `v-model:page`, `itemComponent: StoreCard`, and the `#empty` slot to `OverviewList`.
- Syncs the current page with the URL through `v-model:page` as described below.
- Owns loading, error, and retry presentation around `OverviewList`.

### URL sync

- `?page=` reflects the current page.
- Page changes use `router.push` (preserving unrelated query params) so browser Back/Forward moves between pages; watching `route.query.page` drives the page state on Back/Forward.
- Invalid values (`abc`, `0`, `-2`, `1.5`, repeated `?page=1&page=2`) normalize to a positive integer (first value, floored, fallback 1) and the URL self-heals via `router.replace`.
- Out-of-range high page (e.g. `?page=999`): after the response provides `total`, the page clamps to the last valid page and the URL is corrected via `router.replace`.
- `page=1` is omitted from the URL for a clean default.
- Unrelated query parameters are preserved.

### Loading, error, and retry UX

- **Initial load**: `perPage` skeleton placeholder cards (6 in the demo) with an accessible "Laden…" status; the pager is not rendered yet.
- **Changing page**: current items stay visible while fetching; `loading` is passed to `OverviewList`, which sets `aria-busy` and disables pager controls until the new page arrives. No skeleton flash, no rapid-click race.
- **Error** (initial load, page change, or invalid API payload): the content area is replaced by an error panel with the Dutch error message and an "Opnieuw proberen" button calling `refresh()`. The attempted page stays in the URL/page state so retry refetches it.
- **Scroll**: on page change, the overview section scrolls into view at the top (smooth unless `prefers-reduced-motion` is enabled).

## Store card renderer

`app/components/StoreCard.vue`:

- Receives `{ item, index }` and renders a typed `Store` as a Jumbo-token card: store name, formatted address, website link, and live open/closed status with the next opening when closed.
- `index` is ignored.
- Opening-hours resolution lives in `shared/utils/openingHours.ts` with a reactive clock from `app/composables/useStoreClock.ts`.
- Full agreed design: `docs/tickets/store-card.md`.

## Testing

- **Unit**:
  - `server/utils/paginate.ts`: query normalization (invalid, repeated, decimal, non-numeric), `perPage` clamped to `1 … max(1, min(100, dataset.length))`, page clamping, empty dataset, partial last page.
  - `shared/schemas/stores.ts`: real dataset passes, malformed payloads fail, loose fields preserved.
  - `shared/utils/openingHours.ts`: open/closed boundaries, next-opening lookup, malformed entries, unknown schedules, offset suffixes, and DST handling. See `docs/tickets/store-card.md`.
- **Component**:
  - `OverviewList`: required `total`, page window/ellipsis cases, single-page state shows only `1` with Prev/Next hidden, `perPage` clamped against `total`, prev/next disabled boundaries on multi-page lists, `loading` disables pager and sets `aria-busy`, clamping emits `update:page`, empty state when `total === 0`, transient empty slice suppressed, runtime prop sanitization, `itemComponent` receives `item` and `index`.
  - `StoreCard`: name, address formatting and missing fields, website link visibility, open/closed/unknown statuses, next-opening copy, and live status updates. See `docs/tickets/store-card.md`.
  - `StoresOverview`/consumer: validates response, renders `perPage` skeleton placeholder cards on initial load, error state with retry, URL sync behavior (including invalid/out-of-range values).
- **E2E**:
  - Homepage initial page (6 of 806 stores), next/prev/numbered navigation, `?page=2` deep link, invalid or out-of-range URL correction.
  - Existing homepage assertions that expect the Nuxt welcome page are updated.

## Out of scope (for later sessions)

- Full store-card design (weekly opening hours, location type, facilities, etc.) — the first iteration of the store card is implemented per `docs/tickets/store-card.md`.
- Additional endpoints/resources beyond `/api/stores`; the shared paginate helper and contract are ready for them.
- Multi-language UI switching; all strings are externalized so `@nuxtjs/i18n` can be added later.
- Search, sort, and filtering on the API.
