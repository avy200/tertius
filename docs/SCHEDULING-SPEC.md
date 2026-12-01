# Tertius — Calendar, Availability & Scheduling Specification

Authoritative specification for how Tertius reads availability, computes 45-minute coffee slots, handles manual-hours refresh nudges, and verifies every scheduling rule formally.

---

## 1. Core Scheduling Constants (`src/lib/domain.ts` & `src/lib/time.ts`)

| Constant | Value | Meaning |
|---|---|---|
| `CHAT_DURATION_MINUTES` | `45` | Every coffee chat is 45 minutes on a 15-minute `America/New_York` grid. |
| `WALK_BUFFER_MINUTES` | `15` | Padding added *before and after* every external calendar busy block (`[start - 15m, end + 15m)`). |
| `LOOKAHEAD_WEEKS` | `4` | Rolling 4-week lookahead (`28` days) so busy colleagues can match 2–4 weeks out instead of failing in week 1. |
| `DEFAULT_COFFEE_RULES` | Mon–Fri `09:30–16:30` NY | Default weekday envelope when Google Calendar is connected and no manual narrowing rules are saved. |
| Weekly Cap (`canParticipateInNewProposal`) | `MAX_WEEKLY_CHATS = 2` per ISO week (and `<= 1` live proposal) | Enforced per target week (`getNyIsoWeekKey`), so a capped week 1 never blocks week 2–4 matches. |

---

## 2. Two Availability Modes (`/availability`)

1. **Google Calendar (Recommended — Read-Only Free/Busy):**
   - OAuth scopes: strictly `https://www.googleapis.com/auth/calendar.freebusy` + `userinfo.email` (never `calendar.events`; never reads titles, descriptions, or attendees; never writes to user calendars).
   - Tokens encrypted at rest with AES-256-GCM (`src/lib/google-calendar.ts`); `invalid_grant` automatically flips `syncStatus = "revoked"` and prompts reconnect.
   - Busy intervals are padded by `WALK_BUFFER_MINUTES` (15m each side) via `padBusyIntervals()` before subtracting from `DEFAULT_COFFEE_RULES` (or optional narrowed manual rules).
   - Confirmed matches deliver one-click Google Calendar, Outlook, and Apple `.ics` links (`src/lib/calendar.ts`).
2. **Manual Weekly Coffee Hours (Fallback):**
   - Users select recurring Mon–Fri windows (`9:30–11:30`, `11:30–2:00`, `2:00–4:30` NY) stored in `availability_rules`.
   - **Rolling policy:** Saved weekly patterns roll forward automatically across the 4-week lookahead (never silently widening to "all day" or guessing unchosen times).
   - **Friday empty-window nudge (`sweepAvailabilityNudges` in `/api/cron/daily-sweep`, Vercel Cron `0 13 * * *`):**
     - Runs on **Fridays in `America/New_York`** (`isNyFriday`).
     - Targets **only** members where `shouldSendAvailabilityNudge()` is `true`: `isFriday && status === "active" && optedIn && hasApprovedProfile && !hasConnectedCalendar && manualRuleCount === 0`.
     - Sends one rate-limited SMS (via Textbelt with Telnyx fallback) with a signed `/availability` link (*"add a window or pause anytime"*).
     - **Paused / opted-out members** (`status !== "active"`) are strictly excluded from both matching and nudges.

---

## 3. Verification & Proof Strategy (How Every Rule Is Tested)

| Rule / Invariant | Verification Layer | Authoritative Location |
|---|---|---|
| 15-min walk buffer padding (`padBusyIntervals`) | **Formal Proof (Dafny)** + unit tests | `src/lib/domain.ts` → `src/lib/domain.dfy` |
| Non-overlapping 45-min bookings (`hasNoOverlappingBooking`) | **Formal Proof (Dafny)** + Postgres `FOR UPDATE` integration test | `src/lib/domain.ts` + `integration.db.spec.ts` |
| Per-target-week chat cap (`canParticipateInNewProposal`, `MAX_WEEKLY_CHATS = 2`) | **Formal Proof (Dafny)** + `domain.spec.ts` | `src/lib/domain.ts` + `domain.spec.ts` |
| Proposal state machine & unanimous confirm (`isValidMatchTransition`) | **Formal Proof (Dafny)** | `src/lib/domain.ts` → `src/lib/domain.dfy` |
| Friday nudge eligibility (`shouldSendAvailabilityNudge`) | **Formal Proof (Dafny)** + `domain.spec.ts` | `src/lib/domain.ts` → `src/lib/domain.dfy` |
| DST spring-forward/fall-back, 15-min NY grid, `isNyFriday`, 4-week lookahead | **Deterministic Time Contract Tests** | `src/lib/__tests__/domain.spec.ts` |
| Zero `luxon` outside `time.ts`; zero external I/O inside `db.transaction()` | **Static Architectural Law** | `src/lib/__tests__/architecture.spec.ts` |
| Agent uses only code-computed slots (`MAT-01`, `MAT-02`) | **Tier-1 & Opus Behavioral Evals** | `agent/evals/matching.yaml` |
