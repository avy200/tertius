# Tertius — Code Review Standards

Engineering review checklist for Tertius. Every rule below maps either to a static check (`architecture.spec.ts`), a formal proof (`domain.ts` → Dafny/Z3), or a concrete operational invariant learned during hardening.

---

## 1. Single Sources of Truth & Zero Hardcoding

| Concern | Authoritative File | Review Check |
|---|---|---|
| Business invariants (10 rules) | `src/lib/domain.ts` | Pure TS only; zero I/O, DB, HTTP, env, or clock. Sync `domain.dfy` and pass `pnpm verify:domain` (44 verified, 0 errors). |
| Environment & app defaults | `src/lib/env.ts` | **Zero `process.env` reads** anywhere else in `src/`. Application-level model defaults (`claude-sonnet-5-5` / `claude-haiku-5-5`) live here, not in `.env.local` or call sites. |
| Model contract, pricing & logging | `src/lib/model.ts` | **Zero `@anthropic-ai/sdk` imports** outside `model.ts`; **zero `model.ts` imports** in `src/app/api/**`. Callers request `tier: "primary"` (never hardcoded model IDs). |
| Time & slot math | `src/lib/time.ts` | Sole `luxon` owner. Never compute NY/UTC conversions, DST, or 45-min overlaps in prompts, UI, or routes. |
| Compiled mindprint | `agent/prompts/` → `agent/compiled/` | Edit source in `agent/`, run `pnpm mindprint:compile`, pass Gate G5 (`pnpm mindprint:lint`). **Never hand-edit `agent/compiled/`.** |

---

## 2. Configuration & `.env.local` Hygiene

- **Separate secrets from application settings:** `.env.local` holds **only active secrets and machine-local paths** (`DATABASE_URL`, `CLAUDE_CLI_BIN`, `ANTHROPIC_API_KEY`, `TELNYX_*`, `TEXTBELT_API_KEY`, `SESSION_SECRET`, `DIAG_TOKEN`, `CRON_SECRET`), with mode `0600` and gitignored. Optional override keys belong in `.env.example`, not as empty clutter in `.env.local`.
- **Safe dev / smoke / prod provider routing (`src/lib/env.ts`):**
  - Local dev auto-uses `ClaudeCliModel` when `CLAUDE_CLI_BIN` is set (`getClaudeCliSpawnEnv()` explicitly strips `ANTHROPIC_API_KEY` & gateway keys from the child process so CLI never bills your API key).
  - Local API smoke tests explicitly override with `TERTIUS_MODEL_PROVIDER=anthropic` (`pnpm smoke:api`).
  - `NODE_ENV=production` **always** forces `AnthropicModel` regardless of env flags.
- **Zero-friction local fallbacks:** `src/db/index.ts` uses `pg` for `localhost` and `@neondatabase/serverless` WebSocket `Pool` for Neon; Redis, Textbelt, and Telnyx fall back cleanly when unset locally.

---

## 3. Axiomatic Architecture (`DP1`–`DP7`)

`src/lib/__tests__/architecture.spec.ts` enforces Suh's Independence Axiom automatically:
- Full `7×7` dependency matrix must remain strictly **lower-triangular** (`∀ i < j, M[i][j] = 0`).
- Zero circular imports (DAG) across `src/**`.
- Every new file under `src/lib/` or `src/db/` must be classified into its DP layer.
- `notifier.ts ↛ otp.ts / auth.ts`; `proposals.ts ↛ intros.ts / cafes.ts / runner.ts`.

---

## 4. Concurrency, Transactions & State Machines

- **Zero external I/O inside `db.transaction()`:** Never call Redis (`setSlotHold`/`releaseSlotHold`), SMS (`notifier`), or Claude (`model`/`intros`) inside a Postgres transaction. Commit SQL first, then run post-commit side effects.
- **Deadlock-free locking:** Lock `persons` rows in sorted ID order (`FOR UPDATE` with `.orderBy(...)`, statically enforced in `architecture.spec.ts`) and re-check `hasNoOverlappingBooking()` before confirming a booking.
- **Terminating transitions:** Guard every match status transition with `isValidMatchTransition()`. Exhausted reschedules and account deletions (`DELETE /api/settings`) must terminate active proposals and release holds.

---

## 5. Privacy, Auth & Cost Observability

- **Visibility isolation:** Other members' `matching_only` fields must be stripped by `assembleIntroInputs()` / `filterShareableFields()` in `domain.ts` before any model call.
- **Interview sandbox & modality isolation (structural noninterference):** `src/lib/agent/interview.ts` is a pure single-participant sandbox with **zero** imports of `@/db`, `snapshot.ts`, `proposals.ts`, `runner.ts`, `intros.ts`, `cafes.ts`, `redis.ts`, or `notifier.ts`, and loads strictly `buildSystemBlocks("interview", ...)` (while `runner.ts` and `intros.ts` load strictly `"matching"`). `/api/interview` queries only the signed-in user's own `persons` row and `interview_turns`, and `matching_brief` is hard-locked to `"matching_only"` both server-side and in `/profile`. Enforced statically in `architecture.spec.ts`.
- **Transcript & OAuth token privacy:** Neither `interviewTurns` nor `googleCalendarTokens` may ever be queried or returned under `src/app/api/diag/**`. Google Calendar OAuth uses strictly non-sensitive `calendar.freebusy` + `userinfo.email` scopes with AES-256-GCM token encryption at rest.
- **Rank at the door:** Pre-confirmation SMS and `/proposal/[id]` must never leak counterpart names, titles, or teams.
- **Auth discipline:** Every participant route (excluding `auth/`, `calendar/google/callback/`, `cron/`, `diag/`) uses `withUserAuth`; every `/api/diag/**` route uses `withDiagAuth`; all secret/HMAC checks (including `/api/cron/daily-sweep`) use length-checked `constantTimeEqual()`; all `?t=` links enforce `payload.scope`. All three auth laws are statically enforced in `architecture.spec.ts`.
- **Prompt caching & cost logs:** Every live LLM call uses `buildSystemBlocks(...)` (`cache_control: { type: "ephemeral" }`) and `tier: "primary"` (so interview turns and profile drafts share one warm Sonnet cache). `src/lib/model.ts` prices cache writes (`1.25×`) and cache reads (`0.10×`) accurately and emits `[tertius:llm] provider=... model=... in=... cache_read=... cache_write=... out=... cost=$...` on every real call.

---

## 6. Anti Unit-Test Creep (Proof-First Review Question)

When reviewing any bug fix or new feature, move verification as high up the ladder as possible before adding a unit test:

1. Can this be a **Dafny contract** in `src/lib/domain.ts`?
2. Can this be a **static architectural law** in `src/lib/__tests__/architecture.spec.ts`?
3. Can this be a **Tier-1 deterministic check or Tier-2 metamorphic hyperproperty** in `scripts/run-evals.ts`?
4. If it's a real SQL concurrency property, test it against **real Postgres** in `src/lib/__tests__/integration.db.spec.ts` — never mock Drizzle/Neon internals.

See [TESTING-ARCHITECTURE.md](./TESTING-ARCHITECTURE.md) and [EVAL-PROCESS.md](./EVAL-PROCESS.md) for full details.
