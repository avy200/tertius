# AGENTS.md — Tertius Engineering & Agent Guide

This file is the architectural map for coding agents and engineers working on **Tertius**.

## Core Architecture: "A Thin App Around One Mind"

```
src/app/**              (UI screens + Next.js Route Handlers — thin I/O layer)
    ↓
src/lib/agent/**      (Headless agent orchestration: mindprint, snapshot, runner, validate, intros, proposals)
    ↓
src/lib/domain.ts       (PURE verified core — 7 invariants + LemmaScript //@ contracts; ZERO I/O)
src/lib/time.ts         (Deterministic America/New_York 15-min grid & slot math)
src/lib/env.ts          (Single source of truth for all process.env reads)
src/db/schema.ts        (Single Drizzle Postgres schema — 15 tables)
agent/                  (Mindprinting v2 source-of-truth -> agent/compiled/ is generated; NEVER hand-edit)
```

---

## Single Sources of Truth (Do Not Duplicate)

| Concern | Authoritative Location | Rule |
|---|---|---|
| Business invariants (7 rules) | `src/lib/domain.ts` | Pure TS only; zero DB/HTTP/env/clock access. Regenerate `.dfy` with `lsc gen --backend=dafny src/lib/domain.ts` after edits. |
| Model contract & LLM adapter | `src/lib/model.ts` | First-class `Model` interface (`generate`, `generateJson`) + Anthropic adapter, tier/effort resolution, and pricing. **No other file in `src/` may import `@anthropic-ai/sdk`, and no `/api/**` route may import `src/lib/model` directly.** |
| Action validation gate | `src/lib/agent/validate.ts` | Canonical gate used by both `runner.ts` and `/api/diag/validate`. |
| Environment configuration | `src/lib/env.ts` | **No other file in `src/` may read `process.env` directly.** |
| Diagnostics authentication | `withDiagAuth` in `src/lib/auth.ts` | **Every** route under `src/app/api/diag/**` must wrap its handler(s) in `withDiagAuth`. |
| Time & slot arithmetic | `src/lib/time.ts` | All UTC/NY conversions, DST handling, and 45-min intersections live here — never in prompts or UI. |
| Database schema | `src/db/schema.ts` | All 15 tables; Neon WebSocket `Pool` in `src/db/index.ts` for `SELECT ... FOR UPDATE`. |
| Agent mind & prompts | `agent/prompts/` + `agent/bundles/` | Edit source files in `agent/`, then run `pnpm mindprint:compile`. **Never hand-edit `agent/compiled/`.** |
| Herald Square cafes | `src/db/cafes.seed.ts` | Live-state fixture (`[live-state: not canon]`); never hardcode cafe names into `agent/prompts/`. |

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
pnpm test               # Domain invariants, DST time tests, AND architecture.spec.ts boundary checks
pnpm mindprint:lint     # Gate G5: byte cap, 601-claim link check, banned vocabulary, hygiene
pnpm build              # Production Next.js build (all 28 routes)
```

Optional formal proof verification (requires `brew install dafny`):

```bash
pnpm verify:domain      # lsc check --backend=dafny src/lib/domain.ts
```

## Parallel Development Seams (Agent-Friendly Ownership)

When splitting work across multiple agents, keep ownership disjoint along these natural boundaries:
- **Verified core & time:** `src/lib/domain.ts`, `src/lib/time.ts`, `src/lib/__tests__/`
- **Data & infra adapters:** `src/db/`, `src/lib/env.ts`, `src/lib/redis.ts`, `src/lib/notifier.ts`, `src/lib/auth.ts`, `src/lib/calendar.ts`
- **Headless Tertius engine:** `src/lib/agent/`
- **Diagnostics API:** `src/app/api/diag/`
- **Participant UI & APIs:** `src/app/` (excluding `api/diag/`) and `src/components/`
- **Agent mindprint:** `agent/` + `scripts/`
