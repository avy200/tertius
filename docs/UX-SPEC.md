# Tertius UX & Interaction Specification

**Core Principle:** Tertius behaves like a **single-window mobile/desktop mini-app** (`AppShell`, `100dvh`, zero outer document scroll). Every screen handles **loading**, **empty**, **happy path**, **inline error**, and **edge-case** states with zero browser `alert()`/`confirm()` dialogs and zero dead ends.

---

## Global Mobile & Keyboard Contract

- **Viewport:** `html, body` locked (`100%`, `overflow: hidden`, `overscroll-behavior: none`), `viewportFit: "cover"`, safe-area bottom insets on pinned footers.
- **Touch targets:** Every interactive control is `≥ 44px` tall (`48px` for primary inputs & CTAs).
- **Inputs:** Font size `≥ 16px` (`text-base` or `font-dos text-[22px]`) to prevent iOS Safari auto-zoom; explicit `inputMode`, `autoComplete`, and `enterKeyHint` on every form field.
- **Errors:** Always rendered inline with `role="alert"` — never swallowed silently and never via native browser modals.

---

## Screen-by-Screen State Matrix

### 1. `/` — Landing & SMS Auth
- **States:** `phone` → `code` → redirect (`/interview` for new users, `/home` for returning users).
- **Phone input:** Live `(XXX)XXX-XXXX` formatting (strips non-digits and leading US `1`), NANP validation (`[2-9]XX` area code & exchange), numeric keypad (`inputMode="numeric"`, `pattern="[0-9()-]*"`, `enterKeyHint="send"`). Primary CTA disabled until valid.
- **OTP input:** Accepts **4–8 digits** (Telnyx Verify sends 5-digit codes by default; local dev sends 6-digit codes), `inputMode="numeric"`, `pattern="[0-9]*"`, `autoComplete="one-time-code"`, `autoFocus`, `enterKeyHint="go"`.

### 2. `/interview` — Quick Intro, Private Chat, or Self-Authored Bio
- **States:** `needsBasics` (Quick Intro with config-driven `TEAMS` dropdown) → active chat (`turns`) OR `writeOwnBio` (self-authored bio + optional private note) → `drafting` (dedicated 3-step bio-writing progress screen) → `/profile`.
- **Interactions:**
  - Quick Intro wires `autoComplete` (`name`, `organization-title`, `email`) and `enterKeyHint` (`next` → `done`).
  - **Private Chat:** Auto-growing `<textarea>` composer pinned in `AppShell.footer` (`16px` font, `Enter` sends, `Shift+Enter` newline), refocuses after send, and surfaces inline `role="alert"` errors (restoring unsent text).
  - **Smooth 2-beat wrap-up:** No awkward `Finish` button — once Tertius has a vivid sense of the participant (typically 4–5 replies), Beat 1 warmly notes it has enough for an initial bio and asks if there is anything else to add; Beat 2 closes warmly on the next reply (or immediately if the user asks to wrap up) and transitions cleanly into the 3-step bio-writing progress screen.
  - **Write-your-own-bio mode:** Participants can skip the chat via **`Write my own bio`** to author their bio directly (preserved verbatim via `extractHooksFromSelfBio`) plus an optional private note for Tertius only (stored strictly `matching_only` and never sent to the public hook-extraction prompt).

### 3. `/profile` — Organic Multi-Paragraph Bio
- **States:** `loading` → `empty` (not chatted yet → direct **`Chat with Tertius`** CTA) → clean editable 2–3 paragraph human-portrait bio.
- **Interactions:**
  - Zero HR form boxes, zero shareable/matching-only toggle clutter, zero version/tag noise — just the warm, observant multi-paragraph bio written by Tertius (with `Re-chat` and pinned **`Looks good`** / **`Save bio`** CTA).
  - **Transcript retention contract (`domain.ts` Invariant 10):** Raw `interview_turns` are preserved while reviewing an unapproved draft (`approve = false`) so the participant can return to chat, and cleared immediately once the bio is approved (`approve = true`).
  - Tertius still maintains its private `matching_brief` (`matching_only`) quietly under the hood.

### 4. `/availability` — Google Calendar & Coffee Windows
- **States:** Two-mode switcher (**`Google Calendar`** vs **`Weekly hours`**) covering `disconnected` / `connected` / `revoked` / `unconfigured` OAuth card + Mon–Fri × 3-window grid (`9:30–11:30`, `11:30–2:00`, `2:00–4:30` NY).
- **Interactions:**
  - OAuth callback query params (`connected`, `denied`, `error`, `invalid_state`) surface clear inline feedback banners.
  - All 5 weekday columns fit cleanly inside `390px` with zero horizontal scroll (`aria-pressed` on every slot cell).
  - Quick **`Select all`** / **`Clear`** actions above the grid.
  - Pinned footer saves preferences, shows inline confirmation + direct **`Go to Home`** link once saved.

### 5. `/home` — Waiting Room
- **States:** `loading` → onboarding prompts (`needsProfile` / `needsHours`) → `activeProposal` card → `matches` list ("On the books", or quiet empty state).
- **Meeting phase contract (`domain.ts` `getMeetingPhase`):** Each match card displays an explicit phase badge (`Upcoming` before `slotUtc` vs `Completed` at/after `slotUtc`). **Cancel** is shown *only* while `Upcoming`; **Feedback** is shown *only* once `Completed` (strictly mutually exclusive).
- **Backdrop:** One of only two screens (`/` and `/home`) rendering `VaporwaveBackdrop`.

### 6. `/proposal/[id]` — Time-Only Coffee Invite
- **States:** `loading` → `not_found` (expired/already resolved → direct link to `/home`) → `pending` (`Accept this time` / `Other times` / `Pass on this match`) → confirming/intro interstitial (3-step progress bar while locking slot, assigning cafe, and writing intro) → `accepted` (waiting on other side) → `passed` (`Back to Home`) → `promptHours` (reschedules exhausted → `/availability`).
- **Privacy:** Never reveals other members' names before unanimous confirmation.

### 7. `/match/[id]` — Intro Note, Auto-Assigned Spot & Phase-Gated Actions
- **States:** `loading` → `not_found` (direct link to `/home`) → confirmed intro note + auto-assigned Herald Square cafe + calendar links (Google, Outlook, `.ics`) + phase-gated action (`Upcoming`: 24h cancel & rescue control; `Completed`: quick feedback link).
- **Interactions:**
  - No cafe picker — Tertius auto-assigns a rotated Herald Square coffee spot on confirmation and displays address, cross street, and a direct **`Open in Maps`** link (`cafe.mapsUrl`).
  - In-app two-step cancel confirmation (**`Cancel this chat`** → `POST /api/matches/[id]/cancel`, allowed strictly when `getMeetingPhase === "upcoming"`) releases the booking and triggers same-slot rescue, with inline `role="alert"` error handling and zero browser `window.confirm()` dialogs.

### 8. `/feedback/[matchId]` — Post-Chat Spark
- **States:** Interactive `1`–`5` spark scale (`1 = flat` … `5 = electric`, `aria-pressed`) + optional `whoElse` + optional private note → inline error handling → saved confirmation → `/home`. Enforced server-side via `canSubmitFeedback` (`nowMs >= slotUtcMs`).

### 9. `/settings` — Pause, Sign Out & Data Deletion
- **States:** `active` / `paused` / `opted_out` status chip + one-tap **`Pause matching` / `Resume matching`** (`PATCH /api/settings`) + **`Sign out`** (`POST /api/auth/signout`).
- **Destructive flow:** In-app two-step confirmation (**`Opt out & delete all data`** → **`Yes, delete everything`** / **`Cancel`** via `DELETE /api/settings`, terminating active proposals and releasing holds) — zero browser `window.confirm()` popups.

### 10. `/blueprint` — Interactive Architecture Blueprint Deck
- **Public engineering walkthrough:** https://tertius-one.vercel.app/blueprint (7 URL-hash-addressable sections: `#story`, `#architecture`, `#mind`, `#proofs`, `#lifecycle`, `#matching`, `#admin`) showcasing Tertius's architecture, Mindprinting v2 formation, formal Dafny proofs, participant lifecycle, async 2-pass matching, and `/api/diag/**` Admin API.
