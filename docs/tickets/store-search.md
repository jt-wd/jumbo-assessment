# Store search with autocomplete

**Status:** Implemented

Add search to the stores overview so users can filter the store list, with an autocomplete suggestion list. This document is the agreed design from the grilling session.

## Goal

- A dedicated search field inside `StoresOverview`, above the list. The header grocery search bar stays untouched.
- Filter the server-paginated stores overview by a query string.
- Offer autocomplete suggestions while typing, with keyboard and screen-reader support.
- Keep the dataset server-side; never ship it to the client.

## Scope

- Searchable store fields: `name`, `location.address.street`, `postalCode`, `city` (not `storeId`).
- Server-side filtering over the 806-store dataset, before pagination.
- Dedicated suggestions endpoint for autocomplete.
- URL-synced query (`?q=`), query-aware empty state, and clear-search affordances.
- All visible and accessible strings in both `app/i18n/locales/nl.json` and `app/i18n/locales/en.json`.

## Configuration

One shared config file, `shared/config/search.ts`, imported by client and server:

| Key | Value | Purpose |
| --- | --- | --- |
| `minSuggestQueryLength` | `3` | Minimum normalized query length before suggestions are requested/shown. |
| `minFilterQueryLength` | `1` | Minimum normalized query length before the overview is filtered. |
| `debounceMs` | `250` | Debounce for live filtering and suggestion requests. |
| `maxSuggestions` | `5` | Maximum number of autocomplete suggestions returned/shown. |
| `maxQueryLength` | `100` | Maximum query length enforced client- and server-side. |

No env/runtimeConfig plumbing for now.

## Query normalization and matching

New pure, unit-tested utility module `shared/utils/storeSearch.ts`:

- **Normalize query**: trim leading/trailing whitespace, collapse internal whitespace runs to a single space, cap at `maxQueryLength`, lowercase and strip diacritics for matching. The original typed casing is preserved for display.
- **Matching**: split the normalized query into whitespace-separated tokens. Every token must match as a substring of at least one searchable field (AND across tokens, OR across fields). No fuzzy/typo tolerance.
- **Overview results**: dataset order is preserved (no relevance re-ranking), so pagination stays stable.
- **Suggestion ranking**: prefix matches on store `name` first, then other `name` matches, then address-only matches; dataset order within each tier; capped at `maxSuggestions`.

## Server API

### `GET /api/stores?page=&perPage=&q=`

- Response shape unchanged: `{ items, total, page, perPage }`.
- `q` is read first-value-wins (like `page`/`perPage`) and normalized.
- When the normalized `q` is non-empty (length ≥ `minFilterQueryLength` = 1), filter the dataset **before** pagination; `total` is the filtered count.
- Blank/whitespace-only `q` is ignored.

### `GET /api/stores/suggestions?q=`

- `q` is read first-value-wins and normalized.
- Missing, whitespace-only, or shorter than `minSuggestQueryLength` → `200 { suggestions: [] }` (not an error; the client simply does not request below the minimum).
- Otherwise returns up to `maxSuggestions` ranked matches:

```json
{
  "suggestions": [
    {
      "storeId": "3126",
      "name": "Jumbo Eindhoven Nederlandplein",
      "address": {
        "street": "Nederlandplein",
        "houseNumber": "103",
        "postalCode": "5628AJ",
        "city": "EINDHOVEN"
      }
    }
  ]
}
```

Address fields are optional.

### Validation

- Extend `shared/schemas/stores.ts` with `storeSuggestionsResponseSchema` (and inferred types) for the suggestions response.
- `StoresOverview` validates the suggestions response with zod like the stores response; an invalid suggestions payload is handled as a failed suggestions request.

## `StoresOverview` behavior

- The search field is always rendered at the top, including during the initial skeleton, error panel, and empty states.
- **Live filtering** starts at `minFilterQueryLength` (1 character), debounced by `debounceMs`.
- **Suggestions** are requested from `minSuggestQueryLength` (3 characters), debounced by `debounceMs`; no request when the trimmed query is unchanged.
- While a filtered fetch is in flight, previous results stay visible with `aria-busy` (existing behavior); skeletons only show on the very first load.
- When the query returns zero stores, the empty state is query-aware: e.g. `Geen winkels gevonden voor '{query}'` / `No stores found for '{query}'`, with a clear-search action.
- No result count display and no matched-text highlighting in store cards.
- **Clear search**: in-field clear button (only when there is text) and the empty-state action. Clearing empties the query, drops `?q=`, resets to page 1, refetches the unfiltered overview, closes suggestions, and returns focus to the input.

## URL sync

- `?q=` holds the normalized query; omitted when empty. Whitespace-only/blank values are normalized away.
- Query changes (typing, suggestion selection, clearing) use debounced `router.replace`, so history is not polluted per keystroke.
- Pagination changes keep `router.push`.
- Any query change resets to page 1 and removes `?page=`.
- Pagination preserves `?q=`; deep links and Back/Forward restore the query.

## Autocomplete UX

- New search component (e.g. `app/components/StoreSearch.vue`) implementing the WAI-ARIA combobox pattern:
  - text input with accessible label, `aria-expanded`, `aria-controls`, `aria-activedescendant`;
  - ArrowUp/ArrowDown move the active suggestion, Enter selects, Escape closes, click-outside closes.
- Suggestions show store name and address.
- Selecting a suggestion sets the store's exact `name` as the query, closes the dropdown, and filters the overview.
- Duplicate store names (12 of 806 stores share a name with another store): selecting either suggestion filters to the exact name, showing all stores sharing it. Address disambiguates them in the suggestion list.
- When the query meets the minimum length but no stores match, the dropdown shows a single non-selectable "Geen winkels gevonden" / "No matching stores" status row, announced via the combobox popup.
- Clear button inside the field.

## Security / sanitization

- User input is only ever echoed via Vue text interpolation (never `v-html`), so it is escaped — including in the query-aware empty state.
- Inputs are normalized and capped at `maxQueryLength` on both client and server.

## Files

| File | Responsibility |
| --- | --- |
| `shared/config/search.ts` | Shared configurable search values. |
| `shared/utils/storeSearch.ts` | Pure query normalization, token matching, dataset filtering, suggestion ranking. |
| `shared/schemas/stores.ts` | Add `storeSuggestionsResponseSchema` + types. |
| `server/utils/paginate.ts` | Keep generic pagination; filtering happens before pagination. |
| `server/utils/storeDataset.ts` | Validated stores dataset shared by both endpoints. |
| `server/api/stores.get.ts` | Apply optional `q` filter. |
| `server/api/stores/suggestions.get.ts` | New suggestions endpoint. |
| `app/components/StoreSearch.vue` | Search field + ARIA combobox autocomplete. |
| `app/components/StoresOverview.vue` | Query state, URL sync, fetching/filtering, empty state, clear. |
| `app/i18n/locales/nl.json`, `en.json` | Search/autocomplete/empty-state strings. |

## Testing

- **Unit** (`shared/utils/storeSearch.unit.spec.ts`, `server/api/...` where applicable):
  - query normalization (trim, collapse whitespace, diacritics, casing, capping);
  - token matching across name, street, postal code, city;
  - suggestion ranking tiers and `maxSuggestions` cap;
  - filtering before pagination, `total` = filtered count;
  - suggestions endpoint: missing/blank/short/repeated `q`, ordering;
  - schemas accept valid payloads and reject malformed ones.
- **Component**:
  - `StoresOverview`: search field visibility in loading/error/empty states, debounced filtering, `?q=` sync + normalization, page reset on query change, query-aware empty state escaping, clear behavior.
  - `StoreSearch`: combobox ARIA, keyboard navigation, selection, no-results row, click-outside/Escape, debounced requests, minimum-length gating.
- **E2E** (`e2e/`):
  - typing filters across pages; `?q=` deep link and Back/Forward; suggestion selection; clear search; query-aware empty state with escaped input; minimum-length suggestion gating.

## Out of scope

- Wiring the header grocery search bar to store search.
- Fuzzy/typo-tolerant matching, multi-query/complex ranking.
- Result-count display and matched-text highlighting in store cards.
- Env/runtimeConfig plumbing for the search configuration.
