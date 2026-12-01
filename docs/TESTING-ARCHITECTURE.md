# Tertius — Testing & Proof-Carrying Architecture

How Tertius verifies correctness without unit-test creep. Instead of writing mock-heavy per-route tests that mirror implementation details, verification is layered by proof strength — each layer eliminates an entire class of bugs.

---

## 1. The Five-Layer Verification Ladder

| Layer | Mechanism | Authoritative Files | What It Proves |
|---|---|---|---|
| **1. Formal SMT Proofs** | LemmaScript → Dafny 4.11 + Z3 | `src/lib/domain.ts` → `src/lib/domain.dfy` | Mathematical invariants over **all** inputs (weekly caps, 45-min overlap, match state transitions, visibility isolation, quote grounding). Zero I/O. |
| **2. Architectural Boundary Laws** | Static `7×7` Axiomatic Design Matrix + DAG + AST/import scans | `src/lib/__tests__/architecture.spec.ts` | Strict lower-triangular decoupling (`∀ i < j, M[i][j] = 0`), zero circular imports, single-source-of-truth enforcement (`process.env`, `@anthropic-ai/sdk`, `withUserAuth`/`withDiagAuth`, privacy ban on `interviewTurns` in `/api/diag/**`). |
| **3. Schema & Type Contracts** | Strict TypeScript + Drizzle Postgres schema + Zod | `src/db/schema.ts`, `src/lib/agent/schemas.ts`, `tsconfig.json` | Compile-time verification of every SQL query against all 16 tables; runtime Postgres enforcement of foreign keys, cascades, and unique indexes (e.g., `(person_id, slot_utc)` on `bookings`). |
| **4. Seam & Contract Tests** | Pure-function, DST, auth, and `FakeModel` boundary tests | `src/lib/__tests__/domain.spec.ts`, `contracts.spec.ts`, `model.spec.ts` | Deterministic America/New_York DST/15-min grid edge cases, constant-time/scoped `?t=` tokens, `Model` tier/effort/pricing & `ClaudeCliModel` parsing, graceful refusal fallbacks — zero network, zero module-patching mocks. |
| **5. Real Postgres Concurrency Integration** | Opt-in live SQL race tests (3 tests) | `src/lib/__tests__/integration.db.spec.ts` | The one property static proofs cannot cover: live MVCC serialization under `SELECT ... FOR UPDATE` and unique-index collision prevention when both members accept simultaneously. |

Behavioral verification of the compiled agent mind lives in a separate 3-tier pipeline documented in [EVAL-PROCESS.md](./EVAL-PROCESS.md).

---

## 2. Formal SMT Verification (`domain.ts` → Dafny/Z3)

All 10 pure business invariants live in `src/lib/domain.ts` with LemmaScript `//@ requires`, `//@ ensures`, and `//@ invariant` annotations:

1. **Window & walk-buffer containment** (`isSlotWithinWindows`, `padBusyIntervals`) — 45-min slots stay inside availability windows and outside 15-min-padded busy intervals.
2. **Weekly & live-proposal cap** (`canParticipateInNewProposal`) — hard max `MAX_WEEKLY_CHATS = 2` chats/ISO week and `<= 1` live proposal.
3. **45-min overlap** (`hasNoOverlappingBooking`) — no overlapping confirmed bookings.
4. **Prior-pair & team rules** (`validateMatchGroup`, `isPriorPair`) — different teams; 0 prior pairs in a pair; ≤ 1 prior pair in a trio.
5. **Match state machine** (`isValidMatchTransition`) — total, terminating transition relation.
6. **Visibility isolation** (`filterShareableFields`, `assembleIntroInputs`) — strips other members' `matching_only` fields before any model call.
7. **Notification limits & quote grounding** (`isWithinNotificationLimit`, `verifyRationaleQuotes`) — rate caps plus non-trivial (`≥ 4` non-whitespace chars) verbatim substrings owned by `allowedMemberIds`.
8. **Friday availability nudge** (`shouldSendAvailabilityNudge`) — only active, opted-in, profile-approved members without a connected calendar or manual rules on NY Fridays.
9. **Protocol transition safety & meeting-phase mutual exclusion** (`canRespondToProposal`, `canExpireProposal`, `canCancelConfirmedMatch`, `canRescueIntoConfirmedPair`, `nextIcsSequence`, `canSubmitFeedback`, `getMeetingPhase`) — proposal response vs. expiry mutual exclusion, `upcoming` (cancel-only) vs. `completed` (feedback-only) mutual exclusion, bounded 2→3 rescue trio guard, and strictly increasing `.ics` `SEQUENCE`.
10. **Interview session lifecycle & transcript retention** (`getInterviewState`, `shouldClearInterviewTurnsOnProfileSave`, `canDraftBioFromInterview`) — preserves raw `interview_turns` while reviewing an unapproved draft (`approve = false`) and clears them immediately on bio approval (`approve = true`).

Workflow after editing `src/lib/domain.ts`:

```bash
pnpm verify:domain          # lsc check --backend=dafny src/lib/domain.ts (44 verified, 0 errors)
pnpm verify:domain:verbose  # per-symbol Z3 durations, resource counts, and assertion breakdown
```

---

## 3. Computed Axiomatic Design Matrix (`architecture.spec.ts`)

`src/lib/__tests__/architecture.spec.ts` parses every file under `src/**`, assigns each module to its Design Parameter layer (`DP1`–`DP7`), computes the full `7×7` dependency matrix `M`, and asserts:

- **Lower-triangularity:** `∀ i < j, M[i][j] === 0` (no upward dependencies).
- **Acyclicity (DAG):** zero file-level import cycles across `src/**`.
- **Total classification:** any new unclassified file in `src/lib/` or `src/db/` fails the suite immediately.
- **Security & privacy laws:**
  - Zero direct `process.env` reads outside `src/lib/env.ts`.
  - Zero `@anthropic-ai/sdk` imports outside `src/lib/model.ts`; zero `src/lib/model` imports in `src/app/api/**`.
  - Zero `interviewTurns` references anywhere under `src/app/api/diag/**`.
  - `notifier.ts` never imports `otp.ts` or `auth.ts`; `proposals.ts` never imports `intros.ts`, `cafes.ts`, or `runner.ts`.
  - Every participant API route (excluding `auth/`, `calendar/google/callback/`, `cron/`, `diag/`) is statically verified to use `withUserAuth`; every `/api/diag/**` route uses `withDiagAuth`.
  - `/api/cron/daily-sweep` uses `constantTimeEqual` (never raw `!==` on `cronSecret`).
  - Every `.for("update")` lock on `schema.persons` in `src/lib/agent/proposals.ts` includes `.orderBy(` for deadlock-free lock ordering.

---

## 4. Database & Local Development Testing

Tertius never mocks Drizzle or Postgres internals. Instead:

- **Local dev (`DATABASE_URL="postgresql://localhost:5432/tertius"`):** `src/db/index.ts` automatically selects `pg` (`drizzle-orm/node-postgres`) against local Homebrew `postgresql@15`.
- **Production (`*.neon.tech`):** `src/db/index.ts` selects `@neondatabase/serverless` WebSocket `Pool` (`drizzle-orm/neon-serverless`) for serverless connection pooling and `SELECT ... FOR UPDATE` support.
- **LLM backend (`src/lib/model.ts`):**
  - Default (`TERTIUS_MODEL_PROVIDER="anthropic"`): direct Anthropic API or Vercel AI Gateway.
  - Local testing (`TERTIUS_MODEL_PROVIDER="claude-cli"`): invokes the local Claude Code CLI (`claude -p --output-format json --tools "" --no-session-persistence --safe-mode`) behind the same `Model` interface.
  - Tests: injectable `FakeModel` (zero network).
- **SMS & OTP fallbacks:** production uses **Telnyx Verify API** for OTP sign-in and **Textbelt** (`TEXTBELT_API_KEY`, with Telnyx fallback) for outbound match/confirm/cancel SMS. When unset locally, `src/lib/otp.ts` uses `LocalOtpVerifier` (DB-backed 6-digit codes logged to stdout) and `src/lib/notifier.ts` uses `ConsoleNotifier` (still enforces rate limits and writes `message_logs`).
- **Redis fallback:** when `UPSTASH_REDIS_*` env vars are unset locally, `src/lib/redis.ts` uses an in-memory store.

Run the live Postgres concurrency race test against local Postgres or a Neon dev branch:

```bash
pnpm db:push
pnpm test:integration
```

---

## 5. Verification Commands & Pre-Push Gate

`.githooks/pre-push` (installed automatically via `pnpm install` → `prepare`) runs the full local gate before every push, and `.github/workflows/checks.yml` mirrors it on pull requests:

| Command | Checks |
|---|---|
| `pnpm typecheck` | Strict `tsc --noEmit` across app, schema, and scripts |
| `pnpm test` | 46 default Vitest tests: `architecture.spec.ts` (15 laws: `7×7` matrix + DAG + static rules), `domain.spec.ts` (14), `model.spec.ts` (9), `contracts.spec.ts` (8) |
| `pnpm mindprint:lint` | Gate G5: byte cap, 601-claim link integrity, banned vocabulary, artifact hygiene |
| `pnpm build` | Production Next.js build across all 39 routes (10 pages + 29 API routes) |
| `pnpm verify:domain` | Live Dafny + Z3 SMT proof check — 44 verified, 0 errors (auto-run by pre-push when `dafny` is on `PATH`) |
| `pnpm test:integration` | 3 opt-in live Postgres `SELECT ... FOR UPDATE` concurrency race tests (49 total tests) |
