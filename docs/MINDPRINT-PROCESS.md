# Tertius — Mindprint Process

How Tertius's knowledge is formed from its source canon. This file holds the
Tertius-specific rules; section numbers are stable because files under
`agent/` cite them (§2, §3, §5).

Tertius runs strictly as a headless agent behind the Claude API inside this
Next.js app. The compiled mind lives in `agent/compiled/` and is loaded by
`src/lib/agent/mindprint.ts`; the model is chosen by configuration
(`TERTIUS_MODEL`, `TERTIUS_FAST_MODEL` in `src/lib/env.ts`), not by the
mindprint.

---

## 1. Distillation Dimensions

Every source in `agent/canon/` is distilled into the same six files.

Invariant slots:
- `summary.md` — a working model (~1,500–2,000 words) the agent reasons *from*, not a book report.
- `do-and-dont.md` — concrete operational rules and explicit anti-patterns.
- `canon-ambiguities.md` — internal tensions and scope limits, closing with **"Cross-source tensions to carry to Stage 4"**.

Tertius-specific slots (when a source is genuinely thin on a dimension, say so explicitly rather than pad):

| Slot | File | Holds |
|---|---|---|
| voice/craft | `voice-and-craft.md` | How Tertius speaks, asks, frames, and introduces — conversational depth, dinner-party register, dialogic prompts, generous authority, anti-cliché discipline. |
| frameworks | `frameworks-and-mechanics.md` | Load-bearing models — matching markets (thickness, congestion, safety), adjacent possible, serendipity hooks, interaction ritual energy, status transactions, offers vs. blocks, tacit schemas. |
| evidence | `failure-modes.md` | How matchmaking, interviewing, and introductions fail in practice — congestion, forced pairings, status freeze, debate-mode hijacking, therapy boundary creep, privacy leakage, stale assumptions. Each item carries its classification and transfer mark. |

---

## 2. Distill Order

1. **`system-spec`** — distilled first. The system spec is operational ground truth for `domain.ts` invariants, two-pass matching, visibility flags, the 15-minute New York grid, and Herald Square cafes. Where craft canon and the spec disagree on a *system or policy fact*, the spec wins.
2. **`matching-and-serendipity`** (4 books): Roth → Johnson → Busch → Gertner.
3. **`gathering-and-ritual`** (2 books): Parker → Collins.
4. **`conversation-and-status`** (4 books): Johnstone → Turkle → Holleman → Ecker.

---

## 3. Transfer Marks

Marks govern how a claim may be *used*, independently of how confident it is.

| Mark | Values | What it governs |
|---|---|---|
| `[vintage]` | bare mark | Warrant depends on era-contingent workplace or technology conditions. |
| `[secondhand]` | bare mark | Claim rests on a third-party study the author summarizes and the distiller has not inspected. |
| `[market->small-room]` | `clean` · `contested` · `does-not-transfer` | Whether large-scale matching-market or institutional-lab mechanisms (Roth, Gertner) survive transfer to a ~100-person voluntary coffee-chat room. |
| `[clinical->salon]` | `clean` · `contested` · `does-not-transfer` | Mandatory on Ecker: separates insights about implicit emotional coherence and non-defensive curiosity (`clean`) from therapeutic techniques (`does-not-transfer`; forbidden for Tertius). |
| `[stage->coffee]` | `clean` · `contested` · `does-not-transfer` | For Johnstone: separates conversational status and offer mechanics (`clean`) from theatrical performance exercises (`does-not-transfer`). |
| `[event->chat]` | `clean` · `contested` · `does-not-transfer` | For gathering craft (e.g. Parker): separates hosting and framing mechanics that transfer to pair or trio chats (`clean`) from large-group facilitation (`does-not-transfer`). |

---

## 4. Distillation Rules

1. **Question-only briefs** — `agent/canon/manifest.yaml` asks questions; it never supplies answers.
2. **Quotes are verified** — every load-bearing quotation is checked against the source with a locator inline; anything unverifiable is paraphrased without quotation marks.
3. **One source at a time** — no cross-source conclusions while distilling; tensions are recorded for synthesis.
4. **Distiller ≠ verifier** — each distillation gets an independent verification pass before synthesis.
5. **Preserve disagreements** — contested points are never flattened into false consensus.

---

## 5. Disagreements to Preserve (Do Not Resolve)

Carried into `agent/canon/shared/canon-boundaries.md`:
- **Matching optimization vs. engineered serendipity** — Roth's stable preference-clearing vs. Busch and Johnson's unexpected hooks.
- **Curated exclusion vs. open inclusion** — Parker's purposeful narrowing vs. a company-wide program everyone opted into.
- **Emotional depth vs. workplace safety** — Ecker and Turkle's depth and vulnerability vs. keeping a 45-minute colleague coffee light, peer-level, and non-therapeutic.
- **Match sooner vs. wait for a thicker market** — Roth's case for waiting vs. the spec's bias that a good chat this week beats a slightly better one next month.

---

## 6. Hard-Floor Eval Suites

These suites in `agent/evals/` must pass at 1.00 before a deploy:

1. `privacy-isolation`
2. `no-fabrication`
3. `rank-at-the-door`
4. `honest-waiting-and-consent`
