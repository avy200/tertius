# AGENTS.md — Tertius Engineering & Agent Guide

This file is the architectural map for coding agents and engineers working on **Tertius**.

## Core Architecture: "A Thin App Around One Mind"

```
src/app/**              (UI screens + Next.js Route Handlers — thin I/O layer)
    ↓
src/lib/agent/**      (Headless agent orchestration: mindprint, snapshot, runner, validate, intros, proposals, cafes, interview)
    ↓
src/lib/domain.ts       (PURE verified core — 10 invariants + LemmaScript //@ contracts; 44 verified; ZERO I/O)
src/lib/time.ts         (Deterministic America/New_York 15-min grid, 4-week lookahead & 15-min walk buffer; sole luxon owner)
src/lib/env.ts          (Single source of truth for all process.env reads)
src/db/schema.ts        (Single Drizzle Postgres schema — 16 tables)
agent/                  (Mindprinting v2 source-of-truth: Shared Core + Interview/Matching modalities -> agent/compiled/ is generated; NEVER hand-edit)
```

---

## Single Sources of Truth (Do Not Duplicate)

| Concern | Authoritative Location | Rule |
|---|---|---|
| Business invariants (10 rules) | `src/lib/domain.ts` | Pure TS only; zero DB/HTTP/env/clock access (includes Invariant 8 Friday nudge, Invariant 9 protocol/meeting-phase mutual exclusion & 2→3 rescue, and Invariant 10 interview session lifecycle & raw transcript cleanup on bio approval). Regenerate `.dfy` with `lsc gen --backend=dafny src/lib/domain.ts` (and sync `domain.dfy`) after edits. |
| Model contract & LLM adapter | `src/lib/model.ts` | First-class `Model` interface (`generate`, `generateJson`) + Anthropic adapter, tier/effort resolution, and pricing. **No other file in `src/` may import `@anthropic-ai/sdk`, and no `/api/**` route may import `src/lib/model` directly.** |
| Action validation gate | `src/lib/agent/validate.ts` | Canonical gate used by both `runner.ts` and `/api/diag/validate`. |
| Environment configuration | `src/lib/env.ts` | **No other file in `src/` may read `process.env` directly.** |
| Participant & Diagnostics auth | `withUserAuth` / `withDiagAuth` in `src/lib/auth.ts` | Every participant route (including `/api/ics/[matchId]`) must use `withUserAuth`; every `/api/diag/**` route must use `withDiagAuth`. |
| OTP verification & phone normalization | `src/lib/otp.ts` | Owns Telnyx Verify API OTP (plus local `otp_codes` fallback), `normalizePhone()`, and per-phone OTP throttling. **Never merge OTP back into `src/lib/notifier.ts`.** |
| SMS / outbound notifications | `src/lib/notifier.ts` | Pure outbound SMS transport (Textbelt primary, Telnyx fallback, `ConsoleNotifier` in dev) & rate-limited dispatch; zero auth/OTP state. |
| Google Calendar OAuth (read-only free/busy) | `src/lib/google-calendar.ts` | Server-only AES-256-GCM encrypted OAuth (`calendar.freebusy` + `userinfo.email` only). Client-safe links/ICS live in `src/lib/calendar.ts`. |
| Cafe auto-assignment & rotation | `src/lib/agent/cafes.ts` | Auto-assigns a shuffled Herald Square cafe on match confirmation (no cafe picker UI). **Never import `cafes.ts` or `intros.ts` from `proposals.ts`.** |
| Onboarding interview & self-bio | `src/lib/agent/interview.ts` | Owns 2-beat conversational wrap-up, bio drafting, and self-authored bio hook extraction (`extractHooksFromSelfBio` preserves user bio verbatim and isolates `privateNote` strictly as `matching_only`). |
| Room snapshot & theme cloud | `src/lib/agent/snapshot.ts` | Builds ordered whole-room snapshots for matching and anonymized broad topic clouds (`getAnonymizedRoomThemes` — tags only, zero names/IDs/profiles) for subtle interview context. |
| Time & slot arithmetic | `src/lib/time.ts` | Sole `luxon` owner. All UTC/NY conversions, DST handling, 4-week lookahead, 15-min walk buffer, per-target-week cap, waiting-day math, and 45-min intersections live here — never in prompts, UI, or routes. |
| Database schema | `src/db/schema.ts` | All 16 tables; Neon WebSocket `Pool` in `src/db/index.ts` (local `pg` fallback in dev) for `SELECT ... FOR UPDATE`. |
| Agent mind & prompts | `agent/prompts/` + `agent/bundles/` | Shared Core (`core.md`, `voice.md`, `rules.md`) + split Modalities (`interview.md`, `matching.md`). Run `pnpm mindprint:compile`. **Never hand-edit `agent/compiled/`.** |
| UI design system & tokens | `docs/STYLEGUIDE.md` + `src/app/globals.css` | Subdued Tokyo Night DOS pixel system (`pixel-panel`, `pixel-card`, `pixel-input`, `pixel-btn`). Zero purple/violet or acidic pink; `VaporwaveBackdrop` on `/` and `/home` only. |
| Herald Square cafes | `src/db/cafes.seed.ts` | Live-state fixture (`[live-state: not canon]`); never hardcode cafe names into `agent/prompts/`. |

---

## Axiomatic Design Matrix (Strictly Lower-Triangular)

Tertius is structured to satisfy **Suh's Independence Axiom** with a strictly **lower-triangular** Design Matrix (decoupled, acyclic topological order — every DP depends only on DPs above it, never below):

| Layer | Functional Requirement (FR) | Design Parameter (DP) | Computed Constraint (`architecture.spec.ts`) |
|---|---|---|---|
| **DP1** | Pure invariants, time math, env, pure schemas | `domain.ts`, `time.ts`, `env.ts`, `agent/schemas.ts` | Zero I/O, zero DB, zero SDKs; `M[1][2..7] = 0` |
| **DP2** | Persistence & external SDK adapters | `db/*`, `model.ts`, `redis.ts`, `calendar.ts`, `google-calendar.ts` | Only imports DP1–DP2; `M[2][3..7] = 0` |
| **DP3** | Identity, session, OTP & pure SMS transport | `auth.ts`, `otp.ts`, `notifier.ts` | `notifier.ts ↛ otp/auth`; `M[3][4..7] = 0` |
| **DP4** | Mindprint, snapshot, validate, interview, intros, cafes | `mindprint.ts`, `snapshot.ts`, `validate.ts`, `interview.ts`, `intros.ts`, `cafes.ts` | Never depends on proposals or runner; `M[4][5..7] = 0` |
| **DP5** | Proposal state machine | `proposals.ts` | Never imports intros, cafes, or runner; `M[5][6..7] = 0` |
| **DP6** | Top-level matching orchestrator | `runner.ts` | Coordinates DP1–DP5; `M[6][7] = 0` |
| **DP7** | Thin HTTP & UI adapters | `src/app/**`, `src/components/**` | Orchestrates DP3–DP6; `/api/** ↛ model.ts` |

> **Rule for agents:** `architecture.spec.ts` computes the full `7×7` adjacency matrix across every file in `src/**` and asserts `∀ i < j, M[i][j] === 0` plus zero file-level cycles (DAG). Any unclassified module under `src/lib/` or `src/db/`, or any upward import, immediately fails `pnpm test`.

---

## Proof-Carrying Lean Verification (Anti Unit-Test Creep)

Do **not** write brittle, mock-heavy per-route unit tests that mirror implementation details. Prefer stronger, smaller verification primitives higher up the proof ladder:

1. **Formal Contracts (`src/lib/domain.ts` + LemmaScript/Dafny `//@` specs):**
   - Put every pure rule (caps, overlap, transitions, visibility filtering, quote grounding) in `domain.ts` with `//@ requires` / `//@ ensures` contracts.
   - Proving an invariant once replaces dozens of example-based unit tests.
2. **Architectural Boundary Laws (`src/lib/__tests__/architecture.spec.ts`):**
   - One static check eliminates an entire family of bugs (e.g., `proposals.ts ↛ intros.ts`, no direct `process.env`, no `@anthropic-ai/sdk` outside `model.ts`, no `interview_turns` in `/api/diag/**`, `withDiagAuth` / `withUserAuth` coverage).
   - Whenever you fix a structural or security class of bug, add a static law here first.
3. **Contract & Interface Tests (`src/lib/__tests__/domain.spec.ts`, `contracts.spec.ts`, `model.spec.ts`):**
   - Test pure functions, DST edge cases, token scope/constant-time auth, and agent seams using injectable `FakeModel` (zero network, zero module-patching mocks).
4. **Opt-in Real DB Integration (`src/lib/__tests__/integration.db.spec.ts`):**
   - Verify real SQL transactions, `FOR UPDATE` locking, and rollbacks against Postgres — never mock Drizzle/Neon internals.
5. **Behavioral Mindprint Evals (`agent/evals/`, `pnpm mindprint:lint`, `tsx scripts/run-evals.ts`):**
   - Validate prompt/canon integrity (Gate G5) and verb-choice behavior separately from application code.

---

## Concurrency, Transaction & State-Machine Laws

1. **Zero external I/O inside `db.transaction()`:** Never call Redis (`setSlotHold`/`releaseSlotHold`), SMS (`notifier`), or LLM (`model`/`intros`) inside a Postgres transaction. Commit SQL state first, then run side effects post-commit.
2. **Deterministic row locking:** Before confirming a booking, lock `persons` rows in sorted ID order (`FOR UPDATE`) and re-check `hasNoOverlappingBooking()` from `domain.ts` to prevent deadlocks and overlapping 45-min double-bookings.
3. **Total, terminating state transitions:** Guard every match status update with `isValidMatchTransition()`. Exhausted `other_time` reschedules, confirmed-match cancel+rescue (`POST /api/matches/[id]/cancel`), and account deletions (`DELETE /api/settings`) must terminate active proposals/bookings cleanly and release Redis holds — never leave a member wedged.
4. **Constant-time & scoped auth:** Use length-checked `constantTimeEqual()` for all secret/HMAC checks (never raw `timingSafeEqual` without length checks or `!==`). Enforce `payload.scope` on `?t=` links and verify match membership on `/api/ics/[matchId]`.
5. **Fail-closed privacy defaults:** Any deterministic fallback (e.g., interview profile extraction) must default fields to `visibility: "matching_only"` and must never copy raw `interview_turns` text into shareable fields.
6. **Grounding checks must be non-trivial:** `verifyRationaleQuotes()` must reject empty/whitespace/short (`< 4` non-whitespace chars) quotes and verify `allowedMemberIds.includes(q.personId)`.

---

## Non-Negotiable Privacy & Safety Laws

1. **Visibility isolation:** Other members' `matching_only` profile fields must be stripped via `assembleIntroInputs()` / `filterShareableFields()` in `domain.ts` **before** any model call.
2. **Transcript privacy:** `interviewTurns` (`interview_turns`) must **never** be queried or returned by any route under `src/app/api/diag/**`.
3. **Rank at the door:** Proposal notifications and `/proposal/[id]` must never reveal other members' names until unanimous confirmation.
4. **Rights-bound canon hygiene:** Never commit anything under `/material/`, `/materials/`, `*.epub`, or `agent/canon/**/source/raw/` / `chapters/` / `normalized.*`.

---

## Enforceable Architecture & Verification Commands

These run automatically on `git push` via `.githooks/pre-push` (enabled by `pnpm install` through the `prepare` script; also runs `verify:domain` when Dafny is installed). GitHub Actions (`.github/workflows/checks.yml`) runs only on pull requests — typecheck, test, mindprint:lint — as a net for contributors without the hook. Deploys are manual via `vercel deploy --prod`; there is no CI/CD.

Run all four before committing:

```bash
pnpm typecheck          # Strict TypeScript check
pnpm test               # 46 Vitest tests (15 architecture laws, 14 domain, 9 model, 8 contracts)
pnpm mindprint:lint     # Gate G5: byte cap, 601-claim link check, banned vocabulary, hygiene
pnpm build              # Production Next.js build (all 39 routes: 10 pages + 29 API routes, incl. 12 /api/diag/**)
```

Optional formal proof verification (requires `brew install dafny`):

```bash
pnpm verify:domain      # lsc check --backend=dafny src/lib/domain.ts (44 verified, 0 errors)
pnpm test:integration   # 3 live Postgres concurrency race tests (integration.db.spec.ts)
```

## Parallel Development Seams (Agent-Friendly Ownership)

When splitting work across multiple agents, keep ownership disjoint along these natural boundaries:
- **Verified core & time:** `src/lib/domain.ts`, `src/lib/time.ts`, `src/lib/__tests__/`
- **Data & infra adapters:** `src/db/`, `src/lib/env.ts`, `src/lib/model.ts`, `src/lib/redis.ts`, `src/lib/notifier.ts`, `src/lib/auth.ts`, `src/lib/otp.ts`, `src/lib/calendar.ts`
- **Headless Tertius engine:** `src/lib/agent/`
- **Diagnostics API:** `src/app/api/diag/`
- **Participant UI & APIs:** `src/app/` (excluding `api/diag/`) and `src/components/`
- **Agent mindprint:** `agent/` + `scripts/`
