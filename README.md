# TERTIUS — *The Third Who Joins*

Curated cross-disciplinary 45-minute coffee chats for a ~100-person organization.  
**A thin app around one mind:** deterministic code owns persistence, `America/New_York` time arithmetic, notifications, and 8 formally specified invariants (`src/lib/domain.ts`, 31 Dafny verified); a headless Claude agent (**Tertius**, formed via Mindprinting v2 from 10 domain books + the system spec) makes every judgment call.

---

## Repository Layout

```
.
├── agent/                  # Formed Tertius mind (Mindprinting v2, Stages 0–8)
│   ├── charter.md          # Constraint, ownership seam, registers, 4 hard floors
│   ├── competencies.yaml   # C1–C6 decision contracts
│   ├── config.yaml         # Prompt & bundle manifest
│   ├── canon/              # 11 Gate-G2-verified sources + shared/ synthesis
│   ├── knowledge/          # 601 atomic claims + authority, domain-model, dependencies
│   ├── textbook/           # 6 thematic units (Frame + Workflow + Scenarios + Quiz)
│   ├── methods/            # M1–M6 explicit YAML task methods
│   ├── bundles/            # 4 compressed runtime bundles
│   ├── prompts/            # Shared Core (core, voice, rules) + split Modalities (interview, matching)
│   ├── compiled/           # core-prompt.md + interview-prompt.md + matching-prompt.md + bundles/ + manifest
│   └── evals/              # 2 modality-scoped eval suites (17 cases): interview.yaml (8) + matching.yaml (9)
├── src/
│   ├── lib/
│   │   ├── domain.ts       # Pure TS verified core + LemmaScript //@ contracts (+ .dfy)
│   │   ├── time.ts         # DST-safe America/New_York 15-min grid, 4-week lookahead & 15-min walk buffer
│   │   ├── redis.ts        # Upstash Redis (debounce, holds, rate limits) + dev fallback
│   │   ├── otp.ts          # Telnyx Verify OTP, E.164 phone normalization & per-phone throttle
│   │   ├── notifier.ts     # Pure Telnyx SMS transport + ConsoleNotifier dev fallback
│   │   ├── auth.ts         # Signed sessions, expiring SMS links, Diagnostics auth
│   │   ├── calendar.ts     # Client-safe Google, Outlook, Apple (.ics with incrementing SEQUENCE)
│   │   ├── google-calendar.ts # Server-only AES-256-GCM Google Calendar OAuth (read-only free/busy)
│   │   └── agent/          # Split-modality mindprint loader, snapshot, 2-pass runner, interview, intros, proposals
│   ├── db/                 # Drizzle schema (16 tables), Neon/pg Pool, Herald Square cafe + demo seeds
│   ├── components/         # Lazy R3F vaporwave backdrop + NavBar + OnboardingSteps
│   └── app/                # 9 mobile-first screens + 28 API routes (incl. 12 /api/diag/* & 3 /api/calendar/google/*)
├── scripts/                # Stdlib Python canon normalizer, mindprint compiler/linter, eval runner
└── docs/                   # Process & architecture docs (MINDPRINT-PROCESS, TESTING-ARCHITECTURE, EVAL-PROCESS)
```

### Documentation

- **[docs/MINDPRINT-PROCESS.md](./docs/MINDPRINT-PROCESS.md)** — Mindprinting v2 canon distillation, transfer marks, and preserved disagreements.
- **[docs/TESTING-ARCHITECTURE.md](./docs/TESTING-ARCHITECTURE.md)** — 5-layer proof-carrying verification (Dafny/Z3 SMT, `7×7` Axiomatic Design Matrix, Drizzle schema, `FakeModel`, live Postgres race test).
- **[docs/EVAL-PROCESS.md](./docs/EVAL-PROCESS.md)** — 3-tier axiomatic behavioral evals (Tier 1 deterministic checks, Tier 2 metamorphic hyperproperties, Tier 3 calibrated Opus judge & attestation).
- **[docs/CODE-REVIEW.md](./docs/CODE-REVIEW.md)** — Engineering review checklist: zero hardcoding, `.env.local` hygiene, `DP1`–`DP7` laws, concurrency/privacy safety, and cache/cost observability.

---

## Architecture Highlights

1. **Formation before Function (`agent/`) — Shared Core + Split Modalities**
   - 11 Gate-G2-verified canon sources → **601 atomic claims** (`agent/knowledge/claims/*.yaml`) → cross-source synthesis (`agent/canon/shared/canon-boundaries.md` preserving 9 `Author-Contested` disagreements) → 6-unit thematic textbook + 6 explicit YAML task methods (`M1`–`M6`) → 4 compressed runtime bundles → **Shared Core** (`core-prompt.md`, cached across both modalities) + **Interview Modality** (`interview-prompt.md`, isolated sandbox & dual-bio drafting) + **Matching Modality** (`matching-prompt.md`, whole-room curation & 4-week timing).
   - `pnpm mindprint:lint` verifies zero broken `CLM-*` links, zero banned-vocabulary hits, zero live-state leaks, and the 100 KB per-modality cap.
2. **Verified Core (`src/lib/domain.ts` + LemmaScript)**
   - Pure TypeScript with LemmaScript `//@` contracts (`lsc gen/check --backend=dafny`, 31 verified) proving all 8 invariants: window/walk-buffer containment, ≤1 live proposal & ≤2 chats/week, no overlapping bookings, team/prior-pair/trio rules, unanimous confirmation state machine, `shareable`-only intro visibility isolation, notification rate limits & quote grounding, and Friday availability nudge eligibility.
   - Pre-push hook in `.githooks/pre-push` (full local checks); PR-only checks in `.github/workflows/checks.yml`.
3. **Headless 2-Pass Matching Engine (`src/lib/agent/`)**
   - Redis debounced (`SET NX` 60s) → **Pass 1 (Shortlist)** on ordered whole-room snapshot (stable IDs only, never names) → code-computed shared slots & full profiles → **Pass 2 (Decide)** → Zod + verbatim quote check + `domain.ts` gate → `AgentRun` provenance for dry-run replay.
   - **Contemplation of scale:** At ~100 people, the full pool fits in one cached context window with zero retrieval infra. At 1,000+, `agent/bundles/` already maps 1:1 to on-demand brain areas and `snapshot.ts` can swap in cohort pre-filtering without changing `domain.ts` or the mindprint.
4. **Diagnostics API (`/api/diag/*`)**
   - No admin UI. 12 JSON endpoints gated by `DIAG_ENABLED=true` + `Authorization: Bearer $DIAG_TOKEN` (never exposing interview transcripts):
     - `GET /api/diag/health`, `/users`, `/users/:id`, `/matches`, `/reports/matches`, `/logs/matching`, `/snapshot`, `/runs`, `/runs/:id`
     - `POST /api/diag/runs`, `/runs/:id/replay`, `/slots`, `/validate`

---

## Local Development

```bash
cp .env.example .env.local
pnpm install
pnpm db:push
pnpm db:seed        # Seeds 10 Herald Square cafes + 10 demo participants (+12125550101..0110)
pnpm dev            # http://localhost:3000
```

- **Local SMS Auth:** Without `TELNYX_API_KEY`, `ConsoleNotifier` logs the 6-digit OTP code to your terminal (and shows a dev hint on screen).
- **Local Redis:** Without `UPSTASH_REDIS_REST_URL`, falls back automatically to an in-memory store.

### Verification Commands

```bash
pnpm typecheck          # TypeScript strict check
pnpm test               # Spec invariants & DST-safe time tests (Vitest)
pnpm mindprint:lint     # Gate G5 knowledge lint + banned-vocab + byte cap
pnpm mindprint:compile  # Recompile agent/compiled/ + SHA-256 manifest
pnpm verify:domain      # LemmaScript Dafny proof check (requires `brew install dafny`)
pnpm build              # Production Next.js build
```

---

## Production Deploy (Vercel)

Provision via Vercel Marketplace / Dashboard and set in `.env`:
- **Neon Postgres** (`DATABASE_URL`)
- **Upstash Redis** (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`)
- **Claude via Vercel AI Gateway** (`AI_GATEWAY_BASE_URL`, `AI_GATEWAY_API_KEY` or `ANTHROPIC_API_KEY`)
- **Telnyx SMS & Verify** (`TELNYX_API_KEY`, `TELNYX_VERIFY_PROFILE_ID`, `TELNYX_FROM_NUMBER`)
- **App & Diagnostics** (`APP_URL`, `SESSION_SECRET`, `DIAG_ENABLED=true`, `DIAG_TOKEN`, `CRON_SECRET`)

Daily sweep cron is configured in `vercel.json` (`/api/cron/daily-sweep`).
