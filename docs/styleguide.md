# Styleguide

Small visual foundation for the app, derived from the Kompas design tokens used on [jumbo.com](https://www.jumbo.com). The tokens live in [`app/assets/css/styleguide.css`](../app/assets/css/styleguide.css) and are loaded globally via `nuxt.config.ts`.

## Colors

### Brand

| Token                        | Hex       | Use                                              |
| ---------------------------- | --------- | ------------------------------------------------ |
| `--color-brand-primary`      | `#fcbf00` | Jumbo yellow. Primary buttons and key highlights. |
| `--color-brand-primary-hover`| `#fdcc33` | Primary button hover.                             |
| `--color-brand-primary-active`| `#fdd966`| Primary button active / loading.                  |
| `--color-brand-secondary`    | `#e3000a` | Jumbo red. Accents, promotion badges, emphasis.   |
| `--color-brand-secondary-dark`| `#b60008`| Error text and borders.                           |

### Text, surfaces and states

| Token                   | Hex       | Use                                  |
| ----------------------- | --------- | ------------------------------------ |
| `--color-text`          | `#171717` | Default body text.                   |
| `--color-text-support`  | `#757575` | Secondary / supporting text.         |
| `--color-text-inverted` | `#ffffff` | Text on dark or brand backgrounds.   |
| `--color-text-on-primary`| `#000000`| Text on yellow.                      |
| `--color-bg`            | `#ffffff` | Page background.                     |
| `--color-bg-support`    | `#f1f1f1` | Cards, thumbnails, subtle sections.  |
| `--color-bg-highlight`  | `#fff9e5` | Highlighted rows and selections.     |
| `--color-bg-footer`     | `#232323` | Footer background (dark).             |
| `--color-border`        | `#e3e3e3` | Dividers and input borders.          |
| `--color-focus`         | `#0a4fff` | Focus ring.                          |
| `--color-positive`      | `#00812d` | Success and availability.            |

## Typography

**Font family:** `"Jumbo The Sans", JumboTheSans, "Helvetica Neue", Arial, sans-serif`

Jumbo The Sans is proprietary and not publicly licensed, so the stack falls back to Helvetica Neue / Arial. If a licensed webfont is added later, keep the `--font-sans` token as the single switch point.

| Weight | Token                   | Use                                        |
| ------ | ----------------------- | ------------------------------------------ |
| 400    | `--font-weight-regular` | Body copy and headline defaults.           |
| 700    | `--font-weight-bold`    | Buttons, links, labels, inline `<strong>`. |
| 900    | `--font-weight-black`   | Emphasised words inside headlines.         |

### Type scale

| Element | Token           | Size      | Line height |
| ------- | --------------- | --------- | ----------- |
| `h1`    | `--text-h1`     | 2rem (32px)   | 2.4rem (38.4px) |
| `h2`    | `--text-h2`     | 1.75rem (28px)| 2.1rem (33.6px) |
| `h3`    | `--text-h3`     | 1.5rem (24px) | 1.8rem (28.8px) |
| `h4`    | `--text-h4`     | 1.25rem (20px)| 1.5rem (24px)   |
| `h5`    | `--text-h5`     | 1.125rem (18px)| 1.35rem (21.6px)|
| `h6`    | `--text-h6`     | 1rem (16px)   | 1.2rem (19.2px) |
| Body    | `--text-body`   | 1rem (16px)   | 1.5rem (24px)   |
| Support | `--text-support`| 0.875rem (14px)| 1.25rem (20px) |
| Small   | `--text-small`  | 0.75rem (12px)| 1.125rem (18px)|

Headlines use weight 400 by default, with `<strong>` inside them at weight 900. Body text is 16px; use 14px for supporting copy and 12px for metadata only.

## Spacing and shape

- Spacing follows a 4px base. Available `--space-` suffixes are `1`, `2`, `3`, `4`, `6`, `8` and `12`.
- Cards use `--radius-card` (8px); buttons and pills use `--radius-pill` (200px).
- `--size-touch-target` is 48px. Retry and clear-search action buttons use 18px bold text; pagination buttons use 16px bold text.
