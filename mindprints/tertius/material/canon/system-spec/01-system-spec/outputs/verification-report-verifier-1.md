# Verification Report (verifier-1) — system-spec/01-system-spec (Gate G2)

Companion to `verification-report.md` (verifier-2, accepted with bounded caveat). **Gating verdict: `returned for correction`**, because verifier-1 read `_MINDPRINTING.md` and found two registry MUSTs unmet. verifier-2 deferred to this verdict (board #12). verifier-2's caveats 1–6 stay valid as non-blocking items.

**Source read directly:** `source/raw/Tertius — System Spec (Top Level).md` (309 lines). **Audited:** 6 outputs + `knowledge/claims/system-spec.yaml` (CLM-SPEC-001..050).

## Checks
| # | Check | Result |
|---|---|---|
| 1 | Source fidelity | **Pass.** Script re-check of all 50 claim `quote` fields against the cited line ranges: 50/50 match. About 60 prose locators hand-checked: all correct. 12 diag endpoints ✓; cafe table matches L171–180. Nit: A14 cites L114 for fixed numbers; use L105, L136–L138. |
| 2 | Inference discipline | Mostly pass; gap B3. |
| 3 | Conflict preservation | **Pass.** 21 tensions, gaps and scope limits preserved, none resolved. Mandatory "Cross-source tensions to carry to Stage 4" present (9 items) and covers all 4 seeded PROCESS §5 disagreements. |
| 4 | Applicability | Pass. Native spec, so transfer marks do not apply (stated). `[vintage]` is on cafes. Nit: model names and vendor products are era-contingent and unmarked. |
| 5 | Competency relevance | Pass. Valid C1–C6 IDs throughout. |
| 6 | Doctrine compliance | **Fail on B1, B2.** |

## Blocking fixes
**B1. `temporal` field missing on all 50 claims.** `_MINDPRINTING` Stage 3 requires `temporal` (effective date, `last_verified`, `review_after`, supersession), and says operational authority "MUST carry an owner, effective date, and supersession rule". Suggested values: effective 2026-11-29, owner @Andrew, supersession "newer spec revision supersedes by claim ID". A file-level default with per-claim overrides is acceptable.

**B2. CLM-SPEC-043 is live-state filed as `domain`.** "`live-state` records MUST NOT enter durable shared canon." Either (a) reclassify it as `knowledge_kind: live-state`, reference-only, authority = repo seed file, not consumed by Stage 4 or bundles; or (b) cut the claim to the policy fact (a ~10-cafe seed menu exists and must be verified open with seating before launch) and drop the names. Also mark the summary §6 and frameworks §8 cafe mentions `[live-state: not canon]` plus `[vintage]`. This agrees with verifier-2's "deployment fixture" decision, and adds the doctrine citation.

**B3. Unmarked inferences in summary.md §9.** Tag `[Agent-Inferred]` or narrow to spec scope: (i) never hint at matching-only fields (the spec guarantees input filtering only, L149, L227); (ii) honesty over forced matches; (iii) notifications carry no identities (spec: only the proposal SMS, L25; notes are never in SMS, L151); (iv) "never assert a name" (spec: IDs and times from code, quotes checked, L75–77).

## Non-blocking
Take verifier-2's caveats 1–6 (voice-and-craft §3 glosses; do-and-dont X12, X13, X22, D21 qualifiers; B5–B9 hypothesis labels; stale `source_default` path; CLM-SPEC-034 → A3 relation). In addition: type the claim `relations`; summary is ~1,455 words (fine).

## Human-sign note
Hard-floor claims (007, 019, 003, 012, 030, 031, 039, 044, 046) are independently checked for fidelity here. Human signature is still pending and is not claimed.

## Re-review
After B1–B3, verifier re-checks only the changed lines and flips to `accepted`.

## Re-check (verifier-1): ACCEPTED
B1: temporal on 50/50 claims. B2: CLM-SPEC-043 now live-state, reference-only; summary §6 and frameworks §8 tagged. B3: summary §9 marked or narrowed. Fidelity unchanged; claim IDs and locators intact. Hard-floor claims remain human-sign pending. Final verdict: accepted (with verifier-2 non-blocking caveats applied per #14).
