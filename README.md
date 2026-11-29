# TERTIUS — *The Third Who Joins*

Curated cross-disciplinary 45-minute coffee chats for a ~100-person organization.  
**A thin app around one mind:** deterministic code owns persistence, `America/New_York` time arithmetic, notifications, and 7 formally specified invariants (`src/lib/domain.ts`); a headless Claude agent (**Tertius**, formed via Mindprinting v2 from 10 domain books + the system spec) makes every judgment call.

---

## Architecture

1. **Mindprinting v2 (`agent/`) — Formation before Function**
   - 11 Gate-G2-verified canon sources (`agent/canon/`) → **601 atomic claims** (`agent/knowledge/claims/*.yaml`) → cross-source synthesis (`agent/canon/shared/canon-boundaries.md` preserving 9 `Author-Contested` disagreements) → 6-unit thematic textbook (`agent/textbook/`) + 6 explicit YAML task methods (`agent/methods/M1..M6.yaml`) → 4 compressed runtime bundles (`agent/bundles/`) → 5 prompt sections (`agent/prompts/`, `29.7 KB`, compiled & hashed to `agent/compiled/` as `tertius-01-ee1a06382195`) + 20 behavioral evals (`agent/evals/`).
   - Run `pnpm mindprint:lint` or `pnpm mindprint:compile` to verify zero broken claim links, zero banned-vocabulary hits, zero live-state leaks, and the 100 KB prompt cap.
2. **Verified Core (`src/lib/domain.ts` + LemmaScript)**
   - Pure TypeScript with LemmaScript `//@` contracts (`lsc gen/check --backend=dafny`) proving all 7 invariants (window/exception containment, 1 live proposal & ≤2 chats/week, no overlapping bookings, team/prior-pair/trio rules, unanimous confirmation state machine, `shareable`-only intro visibility isolation, notification rate limit).
   - CI workflow in `.github/workflows/lemmascript.yml`.
3. **Deterministic Time Engine (`src/lib/time.ts`)**
   - Luxon in `America/New_York` (DST-safe), 15-minute grid, 45-minute (3-step) slot intersection & bottleneck detection.
4. **Headless 2-Pass Matching Engine (`src/lib/tertius/`)**
   - Redis debounced (`SET NX` 60s) → **Pass 1 (Shortlist)** on ordered whole-room snapshot (stable IDs only, never names) → code-computed shared slots & full profiles → **Pass 2 (Decide)** → Zod + verbatim quote check + `domain.ts` gate → `AgentRun` provenance for dry-run replay.
   - **Contemplation of scale:** At ~100 people, the full pool fits in one cached context window with zero retrieval infra. At 1,000+, the 4 runtime bundles already map 1:1 to on-demand brain areas and `snapshot.ts` can swap in cohort pre-filtering without changing `domain.ts` or the mindprint.
5. **Diagnostics API (`/api/diag/*`)**
   - No admin UI. 12 JSON endpoints gated by `DIAG_ENABLED=true` + `Authorization: Bearer $DIAG_TOKEN` (never exposing interview transcripts).

---

## Local Development

```bash
cp .env.example .env.local
pnpm install
pnpm db:push
pnpm db:seed        # Seeds 10 Herald Square cafes + 6 demo participants (+12125550101..0106)
pnpm dev            # http://localhost:3000
```

- **Local SMS Auth:** Without `TELNYX_API_KEY`, `ConsoleNotifier` logs the 6-digit OTP code to your terminal (and shows a dev hint on screen).
- **Local Redis:** Without `UPSTASH_REDIS_REST_URL`, falls back automatically to an in-memory store.

### Verification Commands

```bash
pnpm typecheck          # TypeScript strict check
pnpm test               # Spec invariants & DST-safe time tests (Vitest)
pnpm mindprint:lint     # Gate G5 knowledge lint + banned-vocab + byte cap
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
