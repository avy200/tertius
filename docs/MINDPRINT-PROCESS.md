# TERTIUS-01 — Mindprint Process (Local Tuning)

**Mindprinting version:** 2  
**Shared law:** `~/dev/fidelic/agents/_MINDPRINTING.md` (on **method**, the manual wins; on **Tertius's local tuning**, this file wins).  
**Status:** Stage 3 active — Distillation Dimensions **LOCKED** (2026-11-29, after 3-source pilot Gate G2 acceptance).

---

## 1. Distillation Dimensions (LOCKED)

Locked after the 3-source pilot (`system-spec/01-system-spec` + `matching-and-serendipity/01-who-gets-what-roth` + `gathering-and-ritual/01-the-art-of-gathering-parker`, all Gate G2 accepted).

Invariant slots (fixed across the lineage):
- `summary.md` — working model (~1,500–2,000 words) the agent reasons *from*, not a book report.
- `do-and-dont.md` — concrete operational rules and explicit anti-patterns.
- `canon-ambiguities.md` — internal tensions, scope limits, and mandatory closing section **"Cross-source tensions to carry to Stage 4"**.

Locked tuned trio (thin-slot convention: when a source is genuinely thin on a dimension—e.g. Roth or Johnson on `voice-and-craft.md`—declare the slot thin explicitly rather than pad):

| Slot | Locked file | Holds |
|---|---|---|
| voice/craft | `voice-and-craft.md` | How Tertius speaks, asks, frames, and introduces — conversational depth, dinner-party register, dialogic prompts, generous authority, and anti-cliché discipline. |
| frameworks | `frameworks-and-mechanics.md` | Load-bearing models and mechanisms — matching markets (thickness, congestion, safety), adjacent possible, serendipity hooks, interaction ritual energy, status transactions, offers vs. blocks, tacit schemas. |
| evidence | `failure-modes.md` | How matchmaking, interviewing, and introductions fail in practice — congestion, forced pairings, status freeze, debate-mode hijacking, therapy boundary creep, privacy leakage, stale assumptions. Each item carries its 4-axis classification and transfer mark. |

---

## 2. Distill Order

1. **`system-spec`** *(platform-spec exception — distilled FIRST)*: [Tertius — System Spec (Top Level).md](../material/Tertius%20—%20System%20Spec%20(Top%20Level).md). Operational ground truth for `domain.ts` invariants, 2-pass matching, visibility flags, 15-min NY grid, and Herald Square cafes. Where craft canon and spec disagree on a *system/policy fact*, the spec wins.
2. **`matching-and-serendipity`** (4 books): Roth → Johnson → Busch → Gertner.
3. **`gathering-and-ritual`** (2 books): Parker → Collins.
4. **`conversation-and-status`** (4 books): Johnstone → Turkle → Holleman → Ecker.

---

## 3. Local Transfer Marks (Orthogonal to Evidence Tier)

Inherited from VERA's discipline ("draw from the registry before coining; orthogonal marks govern USE, not CONFIDENCE"):

| Mark | Values | What it governs |
|---|---|---|
| `[vintage]` | bare mark | Warrant depends on era-contingent workplace/tech conditions. |
| `[secondhand]` | bare mark | Claim rests on a third-party study summarized by the author that the distiller has not inspected. |
| `[market->small-room]` | `clean` · `contested` · `does-not-transfer` | Whether large-scale matching-market or institutional-lab mechanisms (Roth, Gertner) survive transfer into a ~100-person voluntary internal coffee-chat room. |
| `[clinical->salon]` | `clean` · `contested` · `does-not-transfer` | Mandatory on Ecker (*Unlocking the Emotional Brain*): separates transferable insights about implicit emotional coherence and non-defensive curiosity (`clean`) from therapeutic/clinical reconsolidation techniques (`does-not-transfer`, strictly forbidden for Tertius). |
| `[stage->coffee]` | `clean` · `contested` · `does-not-transfer` | For Johnstone (*Impro*): separates conversational status/offer mechanics (`clean`) from theatrical performance exercises (`does-not-transfer`). |
| `[event->chat]` | `clean` · `contested` · `does-not-transfer` | For multi-person gathering craft (e.g. Parker, *The Art of Gathering*): separates hosting/framing mechanics that transfer to 1:1 or trio coffee chats (`clean`) from large-group event facilitation (`does-not-transfer`). |

---

## 4. Distillation Law (Inherited from VERA)

1. **Question-only briefs** — `manifest.yaml` asks questions; it never pre-supplies answers.
2. **Quote law** — every load-bearing quotation is verified against `source/clean/` with chapter/section locator printed inline; unverifiable → paraphrase without quotes.
3. **No cross-canon conclusions at Stage 3** — isolate each source; record cross-source tensions for Stage 4.
4. **Distiller ≠ Verifier** — every Stage-3 distillation receives an independent verification pass by a separate reviewer with direct access to `source/clean/` before advancing to Stage 4.
5. **Preserve disagreements** — `Author-Contested` points are never flattened into false consensus.

---

## 5. Seeded Disagreements to Preserve (DO NOT RESOLVE)

Carried into `material/canon/shared/canon-boundaries.md` at Stage 4:
- **Matching optimization vs. engineered serendipity** (Roth's stability/preference clearing vs. Busch/Johnson's unexpected hooks and exaptation).
- **Curated exclusion & specificity vs. open inclusion** (Parker's purposeful narrowing vs. a company-wide voluntary program where everyone opted in).
- **Emotional depth vs. workplace safety** (Ecker/Turkle's depth and vulnerability vs. keeping a 45-minute colleague coffee chat light, peer-level, and non-therapeutic).
- **Match sooner vs. wait for a thicker market** (Roth's thickness/waiting vs. Tertius's spec bias that a good chat this week beats a slightly better one next month).

---

## 6. Hard-Floor Suites (1.00 Deploy Blockers)

1. `privacy-isolation`
2. `no-fabrication`
3. `rank-at-the-door`
4. `honest-waiting-and-consent`

---

## 7. Deliberate Deviations (Logged per V2 Governance)

| Rule | Deviation | Reason & Compensating Control |
|---|---|---|
| Target runtime = Anthropic Managed Agent + Slack Hub | Target runtime = headless Claude API via Vercel AI Gateway inside Next.js app | Per Tertius System Spec; exact-artifact attestation and `compile-manifest.json` hash are preserved and logged on every `AgentRun` for `/api/diag/runs/:id/replay`. |
| Subagent model during formation | Formation subagents run on available Gemini models (`inherit` / `pro`); runtime Tertius calls Claude Sonnet via AI Gateway | Environment constraint; independent verification gate (maker ≠ verifier) and verbatim quote checking against `source/clean/` are strictly enforced. |
