# TERTIUS — *The Third Who Joins*

Curated cross-disciplinary 45-minute coffee chats for a ~100-person organization.  
**A thin app around one mind:** deterministic code owns persistence, `America/New_York` time arithmetic, notifications, and **10 formally specified invariants** (`src/lib/domain.ts`, **44 Dafny proofs verified, 0 errors**); a headless Claude agent (**Tertius**, formed via Mindprinting v2 from 10 domain books + the system spec) makes every judgment call.

- **Live App:** https://tertius-one.vercel.app
- **Interactive Architecture Blueprint:** https://tertius-one.vercel.app/blueprint (`#story`, `#architecture`, `#mind`, `#proofs`, `#lifecycle`, `#matching`, `#admin`)
- **Repository:** https://github.com/avy200/tertius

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
│   │   ├── domain.ts       # Pure TS verified core — 10 invariants, LemmaScript //@ contracts (44 Dafny proofs)
│   │   ├── time.ts         # DST-safe America/New_York 15-min grid, 4-week lookahead & 15-min walk buffer
│   │   ├── redis.ts        # Upstash Redis (debounce, holds, rate limits) + dev fallback
│   │   ├── otp.ts          # Telnyx Verify API OTP, E.164 phone normalization & per-phone throttle
│   │   ├── notifier.ts     # Outbound SMS transport (Textbelt primary, Telnyx fallback) + ConsoleNotifier dev fallback
│   │   ├── auth.ts         # Signed sessions, expiring SMS links, Diagnostics auth
│   │   ├── calendar.ts     # Client-safe Google, Outlook, Apple (.ics with incrementing SEQUENCE)
│   │   ├── google-calendar.ts # Server-only AES-256-GCM Google Calendar OAuth (read-only free/busy)
│   │   └── agent/          # Split-modality mindprint loader, snapshot, 2-pass runner, interview, intros, proposals
│   ├── db/                 # Drizzle schema (16 tables), Neon/pg Pool, Herald Square cafe + demo seeds
│   ├── components/         # Lazy R3F vaporwave backdrop + AppShell + NavBar + OnboardingSteps
│   └── app/                # 39 Next.js routes: 10 pages (9 screens + /blueprint) + 29 API routes (incl. 12 /api/diag/*)
├── scripts/                # Stdlib Python canon normalizer, mindprint compiler/linter, eval runner
└── docs/                   # Architecture, verification, scheduling, UX, and design specs
```

### Documentation

- **[AGENTS.md](./AGENTS.md)** — Architectural map, single sources of truth, `DP1`–`DP7` Axiomatic Design Matrix, and agent guardrails.
- **[docs/TESTING-ARCHITECTURE.md](./docs/TESTING-ARCHITECTURE.md)** — 5-layer proof-carrying verification (Dafny/Z3 SMT, `7×7` Axiomatic Design Matrix, Drizzle schema, `FakeModel`, live Postgres concurrency race tests).
- **[docs/MINDPRINT-PROCESS.md](./docs/MINDPRINT-PROCESS.md)** — Mindprinting v2 canon distillation, transfer marks, and preserved disagreements.
- **[docs/EVAL-PROCESS.md](./docs/EVAL-PROCESS.md)** — 3-tier axiomatic behavioral evals (Tier 1 deterministic checks, Tier 2 metamorphic hyperproperties, Tier 3 calibrated Opus judge & attestation).
- **[docs/SCHEDULING-SPEC.md](./docs/SCHEDULING-SPEC.md)** — Calendar free/busy integration, 4-week lookahead, 15-min walk buffer, and Friday nudge rules.
- **[docs/UX-SPEC.md](./docs/UX-SPEC.md)** — Mobile-first single-window state matrix across all participant screens and `/blueprint`.
- **[docs/STYLEGUIDE.md](./docs/STYLEGUIDE.md)** — Subdued Tokyo Night DOS pixel design system, tokens, and typography.
- **[docs/CODE-REVIEW.md](./docs/CODE-REVIEW.md)** — Engineering review checklist: zero hardcoding, `.env.local` hygiene, `DP1`–`DP7` laws, concurrency/privacy safety, and cache/cost observability.

---

## Architecture Highlights

1. **Formation before Function (`agent/`) — Shared Core + Split Modalities**
   - 11 Gate-G2-verified canon sources → **601 atomic claims** (`agent/knowledge/claims/*.yaml`) → cross-source synthesis (`agent/canon/shared/canon-boundaries.md` preserving 9 `Author-Contested` disagreements) → 6-unit thematic textbook + 6 explicit YAML task methods (`M1`–`M6`) → 4 compressed runtime bundles → **Shared Core** (`core-prompt.md`, cached across both modalities) + **Interview Modality** (`interview-prompt.md`, isolated sandbox & dual-bio drafting) + **Matching Modality** (`matching-prompt.md`, whole-room curation & 4-week timing).
   - `pnpm mindprint:lint` verifies zero broken `CLM-*` links, zero banned-vocabulary hits, zero live-state leaks, and the 100 KB per-modality cap.
2. **Verified Core (`src/lib/domain.ts` + LemmaScript/Dafny) & Proof-Carrying Tests**
   - Pure TypeScript with LemmaScript `//@` contracts (`lsc gen/check --backend=dafny`, **44 verified, 0 errors**) proving all **10 invariants**:
     1. Window & 15-min walk-buffer containment
     2. ≤ 1 live proposal & ≤ 2 chats/week cap
     3. No overlapping 45-min bookings
     4. Team/prior-pair/trio composition rules
     5. Match state machine & unanimous confirmation
     6. `shareable`-only intro visibility isolation
     7. Notification rate limits & verbatim quote grounding
     8. Friday availability nudge eligibility
     9. Protocol/meeting-phase mutual exclusion (`upcoming` cancel-only vs `completed` feedback-only) & bounded 2→3 rescue trio guard
     10. Interview session lifecycle & raw transcript cleanup on bio approval
   - **49 automated tests:** 46 default Vitest tests (15 `DP1`–`DP7` architecture laws, 14 domain/time invariants, 9 model contracts, 8 auth/API contracts) + 3 real Postgres `SELECT ... FOR UPDATE` concurrency race tests in `integration.db.spec.ts`.
   - Pre-push hook in `.githooks/pre-push` (full local checks); PR-only checks in `.github/workflows/checks.yml`.
3. **Headless 2-Pass Matching Engine & Async Execution (`src/lib/agent/`)**
   - Redis debounced (`SET NX` 60s) → **Pass 1 (Shortlist)** on ordered whole-room snapshot (stable IDs only, never names) → code-computed shared slots & full profiles → **Pass 2 (Decide)** → Zod + verbatim quote check + `domain.ts` gate → `AgentRun` provenance for dry-run replay.
   - **Durable async orchestration:** `POST /api/demo/run-match` returns `202 Accepted` immediately and executes the 2-pass pipeline in Next.js 15 `after()` with live `agent_runs` stage tracking; production sweeps run daily via Vercel Cron (`0 13 * * *`) on `/api/cron/daily-sweep`.
   - **Contemplation of scale:** At ~100 people, the full pool fits in one cached context window with zero retrieval infra. At 1,000+, `agent/bundles/` already maps 1:1 to on-demand brain areas and `snapshot.ts` can swap in cohort pre-filtering without changing `domain.ts` or the mindprint.
4. **Diagnostics API (`/api/diag/*`)**
   - No admin UI. 12 JSON endpoints gated by `DIAG_ENABLED=true` + `Authorization: Bearer $DIAG_TOKEN` (never exposing interview transcripts or Google Calendar OAuth tokens):
     - `GET /api/diag/health`, `/users`, `/users/:id`, `/matches`, `/reports/matches`, `/logs/matching`, `/snapshot`, `/runs`, `/runs/:id`
     - `POST /api/diag/runs`, `/runs/:id/replay`, `/slots`, `/validate`
5. **Interactive Architecture Blueprint (`/blueprint`)**
   - Self-contained engineering walkthrough at https://tertius-one.vercel.app/blueprint with 7 URL-hash-addressable sections: `#story`, `#architecture`, `#mind`, `#proofs`, `#lifecycle`, `#matching`, and `#admin`.

---

## Local Development

```bash
cp .env.example .env.local
pnpm install
pnpm db:push
pnpm db:seed        # Seeds 10 Herald Square cafes + 10 demo participants (+12125550101..0110)
pnpm dev            # http://localhost:3000
```

- **Local SMS & OTP:** Without `TELNYX_API_KEY`, `LocalOtpVerifier` logs the 6-digit OTP code to your terminal (and shows a dev hint on screen). Without `TEXTBELT_API_KEY` or `TELNYX_API_KEY`, `ConsoleNotifier` logs outbound SMS locally while still enforcing rate limits and writing `message_logs`.
- **Local Redis:** Without `UPSTASH_REDIS_REST_URL`, falls back automatically to an in-memory store.

### Verification Commands

```bash
pnpm typecheck          # TypeScript strict check
pnpm test               # 46 Vitest tests (15 architecture laws, 14 domain, 9 model, 8 contracts)
pnpm test:integration   # 3 live Postgres SELECT ... FOR UPDATE concurrency race tests
pnpm mindprint:lint     # Gate G5 knowledge lint + banned-vocab + byte cap
pnpm mindprint:compile  # Recompile agent/compiled/ + SHA-256 manifest
pnpm verify:domain      # LemmaScript Dafny proof check (44 verified, 0 errors; requires `brew install dafny`)
pnpm build              # Production Next.js build (39 routes: 10 pages + 29 API routes)
```

---

## Production Deploy (Vercel)

Provision via Vercel Marketplace / Dashboard and set in `.env`:
- **Neon Postgres** (`DATABASE_URL`)
- **Upstash Redis** (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`)
- **Claude via Anthropic / Vercel AI Gateway** (`ANTHROPIC_API_KEY`, or `AI_GATEWAY_BASE_URL` + `AI_GATEWAY_API_KEY`)
- **SMS Stack:** **Telnyx Verify API** for OTP sign-in (`TELNYX_API_KEY`, `TELNYX_VERIFY_PROFILE_ID`) + **Textbelt** (`TEXTBELT_API_KEY`, with Telnyx `TELNYX_FROM_NUMBER` fallback) for outbound match/confirm/cancel SMS
- **Google Calendar Free/Busy OAuth** (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, optional `CALENDAR_TOKEN_ENCRYPTION_KEY`)
- **App & Diagnostics** (`APP_URL`, `SESSION_SECRET`, `DIAG_ENABLED=true`, `DIAG_TOKEN`, `CRON_SECRET`)

Daily sweep cron is configured in `vercel.json` (`0 13 * * *` → `/api/cron/daily-sweep`).
