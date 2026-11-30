# Tertius Design System & Styleguide

**Aesthetic:** Subdued **Tokyo Night** terminal palette × crisp **90s DOS / 8-bit** geometry, built **mobile-first** (`390×844` and `320×568`). Calm, nocturnal, legible, zero visual noise.

---

## 1. Color Tokens (`src/app/globals.css`)

All screens MUST use these tokens (or their exact hex values). **Never** introduce purple/violet (`#0c0618`, `fuchsia-*`, `purple-*`), acidic hot pink (`#ff4f9a`), or neon cyan-to-fuchsia gradients.

| Token | Value | Role |
|---|---|---|
| `--night` | `#06080f` | Page background, recessed inputs |
| `--night-panel` | `rgba(10, 13, 24, 0.90)` | Primary & secondary panels |
| `--ink` | `#e2eaf6` | Primary text & headlines |
| `--ink-muted` | `#8c9bb8` | Body copy, secondary labels, inactive nav |
| `--ink-dim` | `#5c6c8a` | Placeholders, footnotes, subtle metadata |
| `--edge` | `#243154` | 2px notched pixel borders |
| `--edge-lit` | `#7aa2f7` | Focused inputs, active selection outlines |
| `--term-blue` | `#7aa2f7` | Primary CTA button, active steps, selected toggles |
| `--term-blue-deep` | `#3d5a99` | Primary button bottom-right bevel |
| `--term-blue-light` | `#a9c4ff` | Primary button top-left bevel |
| `--term-mint` | `#73daca` | Active status, connected calendar, shareable fields, success |
| `--term-rose` | `#b5749b` | Private / `matching_only` visibility badge |
| `--term-danger` | `#e08289` | Validation errors, destructive opt-out/delete actions |
| `--sun-yellow` | `#e0b878` | Draft/paused notices, dev hints, warnings |

---

## 2. Typography

All fonts are self-hosted via `@fontsource/*` (zero runtime network fetches):

| Class | Face | Usage |
|---|---|---|
| `.chrome-title` / `.font-pixel` | `Press Start 2P` | `TERTIUS` brand wordmark and `.pixel-btn` primary actions only |
| `.font-dos` | `VT323` | Page `h1` (`28–34px`), section headings (`20–24px`), nav links, labels, numeric badges, inputs |
| `.font-dos-mono` | `IBM Plex Mono` | Body copy (`12.5–14px`), chat transcripts, consigliere intro notes, multi-line editors |

**Line-break discipline:** Use `text-pretty` on body paragraphs and `whitespace-nowrap` on hyphenated pairs (`45-minute`) or short final phrases so mobile never renders single-word orphan lines.

---

## 3. Core Primitives (`src/app/globals.css`)

All surfaces use crisp **square pixel geometry** (no `rounded-2xl` / `rounded-full` bubbles):

- **`.pixel-panel`** — Primary hero/focus container with `2px` `--edge` shadow border and `4px` top accent bar (`--term-blue → --term-mint → --sun-yellow`). Use once per screen for the main card.
- **`.pixel-card`** — Secondary/inner container with `2px` `--edge` shadow border and no top stripe.
- **`.pixel-input`** — Recessed `--night` text/tel/email/textarea input (`min-h-[46px]`, `--edge-lit` on focus). Keep font size `≥16px` (`text-base` or `font-dos text-[22px]`) to prevent iOS Safari zoom.
- **`.pixel-btn`** — Primary bevelled `--term-blue` CTA (`min-h-[48px]`, dark `#070a14` ink, presses down `2px` on `:active`).
- **`.pixel-btn-secondary`** — Quiet recessed secondary action (`min-h-[44px]`, `--edge` border, `--ink` text, hover `--edge-lit`).
- **`.pixel-btn-danger`** — Quiet destructive action (`min-h-[44px]`, `--term-danger` border & text on translucent dark red ground).
- **`.pixel-chip`** (+ `--mint`, `--blue`, `--rose`, `--amber`) — Compact square status badges and visibility toggles.
- **`.pixel-link`** — Quiet DOS text action (`--ink-muted` → `--term-mint` on hover).

---

## 4. Layout & Single-Window App Shell (`AppShell`)

- **Zero outer page scroll:** `html` and `body` are locked to `height: 100%; overflow: hidden; overscroll-behavior: none`. Every screen lives inside a fixed `100dvh` window (`src/components/AppShell.tsx`) so it behaves like a native mobile app on phones and a centered mini-app on desktop.
- **Internal scrolling only:** `NavBar`, screen headers/steps (`top` slot), and primary actions/composers (`footer` slot) stay pinned; **only** the inner `<main className="app-scroll overflow-y-auto">` pane scrolls when content exceeds the viewport.
- **Mobile-first containers:** `size="sm"` (`max-w-[440px]`) for single-focus flows (`/proposal/[id]`, `/feedback/[matchId]`, `/settings`); `size="md"` (`max-w-[540px]`) for `/home`, `/interview`, `/profile`, `/availability`, `/match/[id]`.
- **Equal edges:** Symmetric `px-4 sm:px-5` gutters; zero horizontal overflow at `320px`.
- **Touch targets:** Every interactive button, link, or toggle outside running text is at least `44px` tall (`48px` for primary inputs & CTAs).
- **3D Backdrop scope:** `VaporwaveBackdrop` renders **only** on `/` (Landing) and `/home` (Waiting Room). All chat, profile, calendar, proposal, intro, feedback, and settings screens render on clean matte `--night` (`#06080f`) for maximum legibility.
