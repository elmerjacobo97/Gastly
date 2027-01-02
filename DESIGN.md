---
name: Eskala Cash
description: Finanzas personales de Eskala: verde mar sobre grafito.
colors:
  sea: "#3dbfa8"
  on-sea: "#06140f"
  sea-deep: "#0b7265"
  graphite-canvas: "#101312"
  graphite-sidebar: "#0c0f0e"
  graphite-card: "#171b1a"
  graphite-raised: "#212726"
  graphite-rule: "#2a3130"
  chalk: "#ebf0ee"
  chalk-muted: "#9aa6a2"
  alert: "#f07b6e"
  alert-deep: "#b3301f"
  paper: "#f3f6f5"
  paper-card: "#ffffff"
  paper-raised: "#e6ecea"
  paper-rule: "#d5ddda"
  ink: "#131918"
typography:
  headline:
    fontFamily: "Geist Pixel Square, ui-monospace, 'SF Mono', monospace"
    fontSize: "1.875rem"
    fontWeight: 500
  title:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 500
  figure:
    fontFamily: "Geist Pixel Square, ui-monospace, 'SF Mono', monospace"
    fontSize: "2.25rem"
    fontWeight: 500
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
  code:
    fontFamily: "Geist Mono, ui-monospace, 'SF Mono', monospace"
    fontSize: "0.75rem"
rounded:
  sm: "2.4px"
  md: "3.2px"
  lg: "4px"
  xl: "5.6px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "20px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.sea}"
    textColor: "{colors.on-sea}"
    rounded: "{rounded.lg}"
    padding: "8px 10px"
    height: "32px"
  button-outline:
    backgroundColor: "{colors.graphite-canvas}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.lg}"
    padding: "8px 10px"
    height: "32px"
  card-surface:
    backgroundColor: "{colors.graphite-card}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.xl}"
    padding: "16px"
  input-field:
    backgroundColor: "{colors.graphite-canvas}"
    textColor: "{colors.chalk}"
    rounded: "{rounded.lg}"
    padding: "4px 10px"
    height: "32px"
---

# Design System: Eskala Cash

## Overview

Eskala Cash is a personal-finance dashboard and part of the Eskala family. Every Eskala product has its own accent and shares everything else: the Geist family (Pixel Square, Sans, and Mono), the pixel icons, near-neutral surfaces, and the meaning of status colors. The accent of Cash is **Sea** (`#3dbfa8`): the money that comes in.

Tokens live in `apps/web/app/globals.css`; logo paths and brand colors live in `apps/web/lib/brand-mark.ts`. The system is built on shadcn/ui (base-nova), with a dark and a light theme.

**Key Characteristics:**

- Sea is the only accent: primary action in dark, active page, focus, and income
- Surfaces are near-neutral graphite or paper, never tinted with the accent
- Three typefaces of the Geist family: Pixel Square for display titles and standout figures (24px+), Sans for reading and UI, Mono for copyable commands, code, and tokens
- Bars are cut into steps, the shape of the Eskala logo
- Motion is quiet: state transitions only, no entrance theater

## Colors

One accent and two themes. Each row lists dark, then light.

| Role                         | Dark      | Light     |
| ---------------------------- | --------- | --------- |
| Canvas (`--background`)      | `#101312` | `#f3f6f5` |
| Card, popover                | `#171b1a` | `#ffffff` |
| Sidebar                      | `#0c0f0e` | `#ebf0ee` |
| Raised, muted fill, hover    | `#212726` | `#e6ecea` |
| Border                       | `#2a3130` | `#d5ddda` |
| Field border (`--input`)     | `#6b7773` | `#7e8b87` |
| Text                         | `#ebf0ee` | `#131918` |
| Muted text                   | `#9aa6a2` | `#56625e` |
| Primary action (`--primary`) | `#3dbfa8` | `#131918` |
| Active page, focus           | `#3dbfa8` | `#0b7265` |
| Income, done (`--positive`)  | `#3dbfa8` | `#0b7265` |
| Overdue, over the limit      | `#f07b6e` | `#b3301f` |

### Named Rules

**The Contrast Rule.** Text reaches 4.5:1 on its real background (tints included); field borders, icons and chart fills reach 3:1. Never dim text with an alpha suffix. In light, amber and sky status text uses the `-700` step; in dark, `-400`.

**The Meaning Rule.** Color is information. Sea means active or money in, amber means close to a limit or due soon, red means overdue, over the limit or destructive. A normal expense is not an error: it uses the text color and a minus sign.

**The One Series Rule.** In a chart, income is Sea and everything else is a neutral step. Rankings use one color, not one per row.

## Typography

Three typefaces of one family, loaded on `<html>` (`GeistSans`, `GeistMono`, and `GeistPixelSquare` from `geist`). Do not add another typeface. The rule: **Pixel to look at, Sans to read, Mono for what gets typed or copied.**

- **`--font-pixel` (`font-pixel`):** Geist Pixel Square, only for page titles and standout figures at 24px or larger (`text-2xl` and up), never smaller. Single weight; `font-synthesis-weight: none` blocks fake bold.
- **`--font-sans` (`font-sans`) & `--font-heading` (`font-heading`):** Geist Sans for everything else — body copy, small shadcn card/dialog/sheet titles, navigation, buttons, forms, tables, labels, badges, metadata, and chart labels. Real weights 400, 500, and 600.
- **`--font-mono` (`font-mono`):** Geist Mono only for commands, code, keys, IDs, tokens, and copyable strings (Telegram bot commands, link token, calendar subscription URL). Never for dates, amounts, counts, or ordinary metadata — use Sans with `tabular-nums` there.
- **Page titles:** 30px (`text-3xl`) in `font-pixel` across dashboard and detail pages, 24px (`text-2xl`) on full-page error screens, and 30px/36px on 404.
- **Key figures:** 24px to 36px in `font-pixel` with `tabular-nums` (`SummaryMetricCards` at 24px, global budget figures at 36px, 404 numeral at 96px/128px).
- **Labels:** 14px in sentence case, never uppercase with wide tracking.
- **Every currency figure, date, and count** uses `tabular-nums`.
- **Share images (Open Graph)** follow the same rule with static `.ttf` files in `apps/web/assets/` (`geist-pixel-square.ttf` and `geist-sans-regular.ttf`), because Satori reads neither woff2 nor variable fonts. Emails keep their system font.

## Layout

- Shell: fixed sidebar (`--sidebar` ink surface) + content column; auth pages use a centered single column at `max-w-sm` (384px).
- Base rhythm is the Tailwind 4px scale; form groups ride `gap-5` (20px), card internals `gap-4` (16px), header-to-content separation is deliberately larger than any internal gap.
- Density is "sobrio y contenido": 32px controls, 12–14px text, tables comfortable-not-cramped.
- Responsive is structural: sidebar collapses to a trigger at `md`, grids collapse to single columns, the auth column never widens past 384px; touch targets stay ≥32px visible with adequate padding.

## Elevation & Depth

Tonal layering is the depth language (canvas → card → raised), and a 1px ambient ring (`ring-foreground/10`) draws the edge. Soft shadows appear only on floating layers: popovers, menus, sheets. There are no gradients, glows or color washes behind content. The one texture is the page grid (`page-grid`): a square `--spacing-grid-dot` dot every `--spacing-grid-cell`, in the foreground color at 7%, shared with the other Eskala products. It is painted on `body`, so it shows behind every view; cards, tables, the sidebar, popovers and dialogs stay solid, and print omits it.

## Shapes

Edges are subtly cut: the radius token is 0.25rem, so `rounded-lg` (4px) is the default control and `rounded-xl` (~5.6px) the default card. Nothing pill-like except small controls (badges, segmented thumbs). Hairlines are always 1px; no thick borders, no colored `border-left` accents, no clipping masks.

## Components

### Buttons

- **Shape:** Barely rounded (4px, `rounded-lg`), 32px tall at default (`h-8`, `text-sm font-medium`).
- **Primary:** Sea field with ink text in dark, ink field with paper text in light (`{colors.sea}` / `{colors.on-sea}`), padding `8px 10px` (icon-adjusted).
- **Hover / Focus:** Hover dims the fill to 80%; focus draws `ring-3 ring-ring/50` plus ring-colored border; press nudges 1px down.
- **Secondary / Ghost / Outline:** Neutral ink fills or transparent with `border-border`; outline inputs get `bg-input/30` in dark.
- **Destructive:** Soft mode — 10–20% red tint with red text, never a solid red slab.

### Cards / Containers

- **Corner Style:** Gentle (5.6px, `rounded-xl`).
- **Background:** `--card` (ink card / paper raised).
- **Shadow Strategy:** Ambient ring only; footer zones may tint `bg-muted/50` with `border-t`.
- **Border:** None separate — the ring is the border.
- **Internal Padding:** 16px (`px-4 py-4`), headers `gap-1`.

### Inputs / Fields

- **Style:** 32px tall, 4px radius, `border-input`, transparent background; icon variants wrap in an `InputGroup` with leading mail/lock glyph and trailing reveal button.
- **Focus:** `ring-3 ring-ring/50` .
- **Error:** `border-destructive` + `ring-destructive/20` + inline `FieldError` under the control; labels are 14px medium in sentence case.

### Navigation

- Sidebar one step darker than the canvas; the active page has a raised fill and a 2px Sea bar. Mobile: sidebar becomes a sheet trigger.

### Logo Mark

- A coin with a stepped Sea edge (`components/brand-mark.tsx`). The face uses `currentColor`; the edge is always `#3dbfa8`. App icons place it on a `#101312` square.
- `components/logo.tsx`: the in-app logo (mark plus the short name "Cash" in one file per theme, from `public/brand/`), always at native size and with no text under it. The full name "Eskala Cash" is used outside the app (page titles, metadata, Open Graph, emails, and notifications) and as the logo's accessible name. The mark alone is for small square spots: the collapsed sidebar and app icons.
- Every screen that displays the logo also shows `EskalaSignature` (login, sidebar footer, error, and 404).

### Eskala Signature

- `components/eskala-signature.tsx`: the plain text "Producido por Eskala", with a link on the name. It never uses the Eskala logo or its ochre: inside a product, the only logo is the product's own.
- It appears on every screen that shows the logo: under the login card, in the sidebar footer, and on the error and 404 screens. The collapsed sidebar hides it.

### Budget Bar

- 20 steps through the `stepped-track` utility, which only masks the bar, so its width stays exact. The fill uses the text color; amber and red appear only near or over the limit.

## Do's and Don'ts

### Do:

- **Do** keep one primary action per view; everything else neutral.
- **Do** render amounts, dates and IDs with `tabular-nums`.
- **Do** separate surfaces with the ambient ring and tonal steps, and reserve drop shadows for floating layers.
- **Do** write labels, titles and table headers in sentence case.
- **Do** check both themes; text must stay AA-compliant.

### Don't:

- **Don't** put white text on Sea; use `--primary-foreground`.
- **Don't** add new saturated hues — the only non-neutrals are Sea and the status colors.
- **Don't** round beyond ~6px or use pills for large surfaces.
- **Don't** stack card-in-card or give cards heavy shadows; the ghost-card (border + wide shadow) is banned.
- **Don't** use gradients, glows, or blur as surface material.
