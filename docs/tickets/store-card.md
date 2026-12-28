# Store card for the stores overview

**Status:** Implemented

`StoreCard.vue` shows the store name, address, available website and map links, and live opening status. When a store is closed, the card shows when it opens next (for example, "Opent morgen om 09:00").

## Scope

- `StoresOverview` passes `StoreCard` to the generic [overview list](overview-component.md).
- Dutch and English labels live under `storeCard.*` in `app/i18n/locales/nl.json` and `en.json`. Examples below use Dutch.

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
   - `postalCode city`, with Dutch postcode spacing applied (`5628AJ` → `5628 AJ`). `shared/utils/storeAddress.ts` preserves the supplied city casing.
   - Ignore `state` and `countryCode`.
   - Omit any line whose parts are all missing.
3. **Status / next opening** — see "Opening hours".
4. **Links** — external links, each opening in a new tab with `target="_blank"` and `rel="noopener noreferrer"`:
   - **Website link** — to `websiteURL`, label "Bezoek website". Hidden when `websiteURL` is missing (stores `3154`, `3725`, `3629`) or is not an `http(s)` URL.
   - **Map link** — to a Google Maps search URL for `location.latitude`/`location.longitude` (built by `shared/utils/mapLink.ts`), label "Bekijk op kaart". Hidden when either coordinate is missing, non-finite, or out of range (`latitude` -90…90, `longitude` -180…180).

**Known data issue:** The coordinates for `3154`, `3725` and `3629` appear to have latitude and longitude reversed. Both values pass the range checks, so the generated links point outside the Netherlands.

### Opening hours

#### Schedule interpretation

- A weekday entry is an open interval when both `opensAt` and `closesAt` are valid: open at `opensAt`, closed at `closesAt` (exact `closesAt` counts as closed).
- Skip a day if either time is missing or invalid, or if `closesAt` is earlier than or equal to `opensAt`. Overnight intervals are unsupported. Store `4786` has empty Saturday and Sunday entries.
- Parse only the `HH:mm` wall-clock part of each value and interpret it as Europe/Amsterdam local time (DST-aware). Ignore the stored offset suffix (`+01:00` / `Z`), because the dataset's offsets are inconsistent with DST (the vast majority use fixed `+01:00`; 3 stores use `Z`). Display times without the suffix (e.g. `08:00`).
- Compute "now" in Europe/Amsterdam so "today"/"tomorrow"/weekday labels and open/closed decisions match the store's local time.
- Check today and the next seven days, including the same weekday next week.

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

- `resolveStoreOpeningStatus` in `shared/utils/openingHours.ts`:
  - takes the store's `openingHours` and an optional `Date` (defaults to now); the timezone is fixed to `Europe/Amsterdam`;
  - returns the resolved status (`'open'` / `'closed'` / `'unknown'`), the next opening (day + time), and no dependency on the system timezone;
  - pure and testable with a fixed clock.
- The reactive clock for live updates remains in the component/composable layer; `StoreCard` consumes the utility.

## i18n

Dutch labels under `storeCard.*`:

- status open: "Nu geopend"
- status closed: "Nu gesloten"
- opens today: "Opent vandaag om {time}"
- opens tomorrow: "Opent morgen om {time}"
- opens later: "Opent {weekday} om {time}" (weekday from `storeCard.weekdays.*` via `t()`, e.g. "maandag")
- unknown hours: "Openingstijden onbekend"
- website link label: "Bezoek website"
- map link label: "Bekijk op kaart"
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
- **Map links** (`shared/utils/mapLink.unit.spec.ts`): URL construction and coordinate validation.

## Out of scope

- Full weekly opening-hours display per card.
- Highlighting today's hours, holiday schedules, or closed exceptions.
- Additional store fields (facilities, commerce channels, distance).
- Embedded or interactive maps (the map link opens an external map instead).
- Changes to `OverviewList`, the `/api/stores` contract, or the shared store schema.
