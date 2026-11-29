# Verification Report — conversation-and-status/01-impro-johnstone (Gate G2)

**Verifier:** verifier (maker = distiller-convo; maker ≠ verifier)
**Source read directly:** `source/clean/chapters/` (`06-introduction.md`, `07-notes-on-myself.md`, `08-status.md`, `09-spontaneity.md`, `10-narrative-skills.md`, `11-masks-and-trance.md`) + `integrity-report.md`.
**Audited:** 6 files in `outputs/` + `knowledge/claims/01-impro-johnstone.yaml` (CLM-JOHNSTONE-001..045).

## Verdict: `accepted with bounded caveat`

Fidelity, inference discipline, and `[stage->coffee]` transfer separation are very strong. No fabricated quotes, no wrong locators, and honest admission of every source silence (workplace status freeze, "defensive wimping", same-status general rule). Three schema/registry caveats below should be normalized at next touch or Stage 4 intake; none blocks Stage 4.

## V2 Checks

| # | Check | Result |
|---|---|---|
| 1 | Source fidelity | **Pass.** Script check: 45/45 YAML `quote` fields match verbatim in the cited chapter file; all 44 `:Lnn` line locators land on the exact line (CLM-042 lacks `:Lnn`, see N1). 165 prose quoted spans checked across all 6 files: 162 match verbatim; the 3 non-matches are a minor morph (`"charming modesty"` vs source `'charmingly modest'` at `08-status.md:L75`, N3), a scare-quote (`"pleasantly"`), and a nested-quote parse artifact (`"No" sayers into "Yes" sayers`). Section numbers (`08-status.md` §§ 1–9, `09-spontaneity.md` §§ 1–7, `10-narrative-skills.md` §§ 1–5) all verified against chapter text. |
| 2 | Inference discipline | **Pass.** Every Tertius implication is explicitly marked `[AI]` / *Agent-Inferred*. Source gaps are stated plainly: FM2 notes Johnstone has no junior/senior workplace freeze passage; FM3 notes he does not use "defensive wimping"; A-06 notes no general rule for same-status pairings. `CLM-JOHNSTONE-014` is properly `Author-Contested`. |
| 3 | Conflict preservation | **Pass.** 9 internal tensions (A-01..A-09) preserved without resolution (e.g. universal status vs. unreliable perception; blocking as aggressive vs. "No" as rewarded safety; non-interference vs. directive studio exercises). Mandatory closing section "Cross-source tensions to carry to Stage 4" is present with 8 items, strictly recording Johnstone's side without pre-deciding unread sources. |
| 4 | Applicability | **Pass.** `[stage->coffee: clean|contested|does-not-transfer]` is applied systematically across all 45 claims and all prose outputs. Theatrical exercises (insult lists, max-gap master/servant, space/objects, masks/trance, comedy-as-lowering) are cleanly quarantined as `does-not-transfer` with `consumers: []`. Four relayed studies (Bion, Strongman/Stanford, Couch & Kenison, psychiatric nursing book) are flagged `[secondhand]` in `scope` and `canon-ambiguities.md` §B. |
| 5 | Competency relevance | **Pass.** Transferable claims map to valid C1–C6 IDs; non-transferable/non-usable claims (CLM-018..021, 030, 043..045) correctly have `consumers: []`. |
| 6 | Doctrine compliance | **Pass with caveats C1–C3.** No silent resolution, no fabricated citations, no cross-canon conclusions at Stage 3. `failure-modes.md` uses the 4 V2 axes (`canon_relation · evidence_mode · verification · confidence/standing`). |

## Bounded caveats (carry to Stage 4; fix at next touch)

**C1. `temporal` field missing on all 45 claims.** `_MINDPRINTING.md` Stage 3 lists `temporal` in the claim registry MUST table. Because *Impro* (1979) is a static craft book rather than operational authority, this is a bounded caveat rather than a return. Add `{effective: "1979 (publication)", last_verified: null, review_after: "none; static book", supersession: "n/a"}` at next touch.

**C2. `evidence_mode` uses free-text labels.** The YAML uses 20+ descriptive strings (`"Definition"`, `"Worked example"`, `"Game description"`, `"Autobiography"`, etc.) instead of the `_MINDPRINTING.md` controlled vocabulary (`Spec/standard`, `controlled test`, `field study`, `case`, `mechanism`, `traceable author statement`, `expert judgment`, `other`). Normalize at Stage 4 intake or next touch.

**C3. Agent-Inferred Tertius implications have no standalone claim records.** Implications such as FM2 (workplace status freeze), FM10 (over-acceptance false-yes hazard), and Do/Don't `[AI]` rules appear in prose and claim `scope` notes, not as `Agent-Inferred` claim records. Stage 4 must not cite them by claim ID until registered (or must synthesize them with explicit `Agent-Inferred` standing).

## Nits (non-blocking)

- **N1.** Add `:Lnn` to `CLM-JOHNSTONE-042` locator (`07-notes-on-myself.md` is the only claim missing a line number).
- **N2.** Include `[secondhand]` directly in `transfer_mark` (not only `scope`) on CLM-010, CLM-014, CLM-031, CLM-043, and `[vintage]` on 1960s–70s class-based examples, for uniform machine filtering.
- **N3.** `summary.md` L16 quotes `"charming modesty"` — source `08-status.md:L75` reads `'charmingly modest'`; either drop the quotes or quote verbatim.
- **N4.** `failure-modes.md` bottom table ("Theatrical exercises that do not transfer") still displays the old local axes in its `Axes` column (compensated by the header note on L5).

## Human-sign note
Craft source; no hard-floor operational rule is authored here (hard floors live in `system-spec`). All 45 claim quotes and 165 prose quotes were verified against `source/clean/chapters/`. Human sign-off remains pending and is not claimed.
