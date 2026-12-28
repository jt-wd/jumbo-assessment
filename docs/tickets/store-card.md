# Store card for the stores overview

**Status:** Implemented

Replace the placeholder JSON renderer used on the homepage stores overview with a real store card (`StoreCard.vue`). Each store card shows the store name, its address, a link to the store's website, a link to the store's location on a map, and whether the store is currently open. When the store is closed, it shows when the store opens next (for example, "Morgen om 09:00" rendered as "Opent morgen om 09:00").

## Scope

- New `app/components/StoreCard.vue` rendering a typed `Store`.
- `StoresOverview` switches from `ItemCard` to `StoreCard`; `OverviewList` stays generic and unchanged.
- Delete `app/components/ItemCard.vue` and update the existing overview ticket to reference `StoreCard` instead of the demo JSON renderer.
- All visible and accessible strings in Dutch, in `app/i18n/locales/nl.json` under `storeCard.*`.

## Component: `StoreCard.vue`

### API

```ts
defineProps<{
  item: Store
  index?: number
}>()
```

- `item` is the validated store from `storeSchema` (`#shared/schemas/stores`).
- `index` is ignored (kept so `StoreCard` fits the generic `itemComponent` contract of `OverviewList`).
- Root element is `<article class="item-card">`.
- Store name is rendered as an `<h2>`.
- No store image or additional fields (facilities, distance, etc.) in this iteration.

### Content and layout

Stacked card styled with the existing Jumbo tokens (white surface, `--color-border` border, `--radius-card`, padding, spacing tokens), no grid requirement:

1. **Header row** — store name (`<h2>`) on the left; open/closed status as a pill/badge on the right:
   - open: green (`--color-positive` tint/semantics);
   - closed: neutral/support styling.
2. **Address** — semantic `<address>` with two lines:
   - `street houseNumber` (omit `houseNumber` when absent — some `street` values already include the number);
   - `postalCode city`, with Dutch postcode spacing applied (`5628AJ` → `5628 AJ`); keep city uppercase as provided in the data.
   - Ignore `state` and `countryCode`.
   - Omit any line whose parts are all missing.
3. **Status / next opening** — see "Opening hours".
4. **Links** — external links, each opening in a new tab with `target="_blank"` and `rel="noopener noreferrer"`:
   - **Website link** — to `websiteURL`, label "Bezoek website". Hidden entirely when `websiteURL` is missing (3 stores) or is not an `http(s)` URL.
   - **Map link** — to a Google Maps search URL for `location.latitude`/`location.longitude` (built by `shared/utils/mapLink.ts`), label "Bekijk op kaart". Hidden when either coordinate is missing, non-finite, or out of range (`latitude` -90…90, `longitude` -180…180).

### Opening hours

#### Schedule interpretation

- A weekday entry is an open interval when both `opensAt` and `closesAt` are valid: open at `opensAt`, closed at `closesAt` (exact `closesAt` counts as closed).
- A day with a missing or invalid `opensAt`/`closesAt` pair (e.g. `{}`) is treated as not providing usable hours and is skipped when looking for the next opening.
- Parse only the `HH:mm` wall-clock part of each value and interpret it as Europe/Amsterdam local time (DST-aware). Ignore the stored offset suffix (`+01:00` / `Z`), because the dataset's offsets are inconsistent with DST (the vast majority use fixed `+01:00`; 3 stores use `Z`). Display times without the suffix (e.g. `08:00`).
- Compute "now" in Europe/Amsterdam so "today"/"tomorrow"/weekday labels and open/closed decisions match the store's local time.
- Search forward up to 7 days (including the current day) for the next opening.
- `closesAt` equality counts as closed.

#### Status and copy

| State | Status badge | Additional line |
| --- | --- | --- |
| Currently open | "Nu geopend" | — |
| Currently closed, opens later today | "Nu gesloten" | "Opent vandaag om {time}" |
| Currently closed, opens tomorrow | "Nu gesloten" | "Opent morgen om {time}" |
| Currently closed, opens later (up to 7 days ahead) | "Nu gesloten" | "Opent {weekday} om {time}", e.g. "Opent maandag om 08:00" |
| No usable opening hours in the schedule (e.g. store `3071`, which only has `closesAt`) | "Openingstijden onbekend" in place of `Nu geopend`/`Nu gesloten` | — |

For stores with a valid schedule that are closed, a next opening is always found within the following 7 days.

#### Live updates, clock source and SSR

- Status is live: it updates while the page stays open, refreshing at minute/transition boundaries (opening, closing, midnight) — not a static snapshot.
- Initial SSR render and client hydration must agree on the same timestamp to avoid hydration mismatch and flicker: the server timestamp is adopted on the client, then the reactive clock ticks locally.

## Logic placement

- New pure utility `shared/utils/openingHours.ts`:
  - takes the store's `openingHours` and an injected `now` (`Date`/timestamp) plus the Europe/Amsterdam timezone;
  - returns the resolved status (`'open'` / `'closed'` / `'unknown'`), the next opening (day + time), and no dependency on the system timezone;
  - pure and testable with a fixed clock.
- The reactive clock for live updates remains in the component/composable layer; `StoreCard` consumes the utility.

## i18n

Add to `app/i18n/locales/nl.json` under `storeCard.*`:

- status open: "Nu geopend"
- status closed: "Nu gesloten"
- opens today: "Opent vandaag om {time}"
- opens tomorrow: "Opent morgen om {time}"
- opens later: "Opent {weekday} om {time}" (weekday from `storeCard.weekdays.*` via `t()`, e.g. "maandag")
- unknown hours: "Openingstijden onbekend"
- website link label: "Bezoek website"
- weekdays: `storeCard.weekdays.monday` … `storeCard.weekdays.sunday`

All strings read through `useI18n()` / `t()`.

## Tests

- **Unit** (`shared/utils/openingHours.unit.spec.ts`):
  - open/closed within a day, exactly at `opensAt` and `closesAt`;
  - next opening later today, tomorrow, and later in the week;
  - closed day / missing and malformed `opensAt`/`closesAt` entries skipped;
  - store with no usable entries → unknown;
  - `Z`-suffixed store data and summer/winter DST handling;
  - timezone-independent with an injected `now`.
- **Component** (`app/components/StoreCard.nuxt.spec.ts`):
  - renders name, address (including missing `houseNumber` and postcode spacing), website link (external, new tab) and its omission when missing/invalid;
  - all status states and strings for fixed clocks: open, closed opening today/tomorrow/later, unknown hours;
  - status updates when the clock crosses a boundary.
- **Existing tests**: update `app/components/StoresOverview.nuxt.spec.ts` and `e2e/` assertions that currently expect raw JSON (`"storeId": "…"`) to assert the rendered store card instead (e.g. store name / link).
- **Docs**: update `docs/tickets/overview-component.md` — `StoreCard` replaces `ItemCard` as the item renderer, and "custom store-card design" moves out of the out-of-scope list.

## Out of scope

- Full weekly opening-hours display per card.
- Highlighting today's hours, holiday schedules, or closed exceptions.
- Additional store fields (facilities, commerce channels, distance).
- Embedded or interactive maps (the map link opens an external map instead).
- Changes to `OverviewList`, the `/api/stores` contract, or the shared store schema.
