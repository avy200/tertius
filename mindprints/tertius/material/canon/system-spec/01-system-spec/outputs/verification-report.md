# Verification Report: system-spec/01-system-spec (Gate G2)

**Verifier:** verifier-2 (maker != verifier). **Source read:** `source/raw/Tertius — System Spec (Top Level).md`, all 309 lines. There is no `source/clean/chapters/` or `integrity-report.md` for this single-file spec. Locators are line numbers.
**Scope:** all 6 outputs and `knowledge/claims/system-spec.yaml` (CLM-SPEC-001..050).

## Verdict: ACCEPTED WITH BOUNDED CAVEAT

I found no fabricated quotes, no wrong load-bearing numbers and no wrong locators. The caveats below are labeling and scope issues. Fix them at the next touch, or carry them as stated into Stage 4. None blocks Stage 4.

## V2 checks

| Check | Result |
|---|---|
| Source fidelity | Pass. I hand-checked the quotes in claims 001-050 and in the prose files against the spec. These are the same items the distiller machine-checked. Numbers all match: 15-min grid, 45 min, 24h/48h, 60s, 2 tries, ≤2/week, 7 invariants, 12 endpoints, 10 cafes, ~150 tokens. The cafe table matches L171-L180 line for line. Line locators in the prose files all land on the cited text. This covers L9-L14, L25, L57, L103-L116, L126, L136-L140, L149, L218-L230, L246-L274. |
| Inference discipline | Mostly pass. The Agent-Inferred marking on CLM-SPEC-050, the failure-modes residuals, and the A1 reading "weekly limit = 2" is correct and bounded. There are four unmarked inferences (blocking-free fixes 1-3 below). |
| Conflict preservation | Pass. `canon-ambiguities.md` preserves 14 spec tensions and gaps without resolving them, e.g. A1, A3, A4, A6, A11 and A14. The mandatory "Cross-source tensions to carry to Stage 4" section is present. It covers all 4 seeded disagreements in PROCESS §5. |
| Applicability | Pass. This is a platform spec, so the transfer marks correctly do not apply (stated in failure-modes). `[vintage]` is correctly applied to the cafe list, A21 and F11. |
| Competency relevance | Pass. Every claim has `consumers` mapped to C1-C6. |
| Doctrine compliance | Pass with one caveat (fix 4). No silent resolution. The "spec wins on policy" statement follows PROCESS §2. |

## Caveats (non-blocking, numbered)

1. **`summary.md` §9 "What an agent should carry away"** has four bullets with no marker. Two are only partly in the spec: "never hint at a matching-only field" (the spec guarantees code-filtered inputs only, L149) and "Notifications … carry no identities or note bodies" (L25 covers proposals only; L151 covers notes). "Prefer honesty over forced matches" is a synthesis of L11, L99 and L111. Mark the section **[Agent-Inferred]**.
2. **`voice-and-craft.md` §3** has two unmarked glosses. "Honesty without false precision or fake abundance" is the distiller's reading of L22. "Statements about people should be hedged as hypotheses" is an extrapolation of L80, which concerns notebook entries. "Waiting is acknowledged, not hidden" is also a reading of L24. Mark all three **[Agent-Inferred]**.
3. **`do-and-dont.md`** has three problems:
   - X13 "Never show pool statistics" overstates L22, which is time-bound ("since early on there is no pool to report"). Add the qualifier `[early-stage]`.
   - X12 and X22 sit under "hard prohibitions" but are stated as aims or heuristics in the spec (L99, L80). Move them to DO or add "(soft)".
   - D21 "Remind people…" assigns to the agent what the spec assigns to reschedule notices (L159). Mark it **[Agent-Inferred]**.
4. **`canon-ambiguities.md` B5-B9** characterize Johnstone, Holleman, Collins, Parker and Busch positions before those sources are distilled. B1-B4 are fine because they are seeded in PROCESS §5. For B5-B9 add a line "hypothesis, unread sources, no authority" so they do not read as cross-canon conclusions at Stage 3. B9 is too vague to act on ("any canon on stability").
5. **Claims vocabulary.** `_MINDPRINTING.md` is not in the repo, so I could not confirm the enums. Only these two items look non-standard:
   - CLM-SPEC-050 `evidence_mode: other (distiller inference)` is free text. Align it to the canonical Agent-Inferred evidence mode if one exists.
   - The `source_default` path `material/Tertius — …` is stale. The file lives at `…/01-system-spec/source/raw/…`. The process doc links the same stale path, so fix both or neither.
   - `knowledge_kind` (policy/interface/method/heuristic/domain), `canon_relation: Author-Explicit` and `evidence_mode: Spec/standard` are used consistently. I cannot confirm that they are canonical.
6. **A1/CLM-SPEC-034 link.** CLM-SPEC-034 asserts a single zone (L124) without a `relations` pointer to the A3 tension (per-person `tz`, L198). Add the pointer, or note the tension in the claim.

## Decision on CLM-SPEC-043 (cafe list)

Keep it, but treat it as a **deployment fixture**, not a rule.
- It is live state: external facts that the spec itself says may be stale (L167).
- Keep `confidence: medium` and `[vintage]`.
- Add a note in the claim that consumers (C5) must not cite specific cafes as verified. Only the mechanism in CLM-SPEC-042 is canon.
- Do not promote it above `proposed` standing until someone checks the list before launch.

## Checks of the distiller's specific requests

- **Line locators:** correct in all six files.
- **Agent-Inferred items:** correctly bounded in CLM-SPEC-050, the failure-modes A-notes and Residual bullets, and the frameworks Pass-1 slot awareness note. The unmarked ones are listed in caveats 1-3.
- **Word count:** summary is about 1,455 words. That is fine.
- **CLM-SPEC-047:** the endpoint count of 12 is correct.
