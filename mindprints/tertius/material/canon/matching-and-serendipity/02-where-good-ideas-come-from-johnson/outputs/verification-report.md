# Verification Report — matching-and-serendipity/02-where-good-ideas-come-from-johnson (Gate G2)

**Verifier:** verifier (maker = spec-distiller; maker ≠ verifier)
**Source read directly:** `source/clean/chapters/` (09–17, plus 23-1.md for the one footnote cited). Locator format `chNN:Lnn` = chapter file prefix plus line.
**Audited:** 6 outputs + `knowledge/claims/02-where-good-ideas-come-from-johnson.yaml` (CLM-JOHNSON-001..052).

## Verdict: `accepted with bounded caveat`

Fidelity is excellent. No fabricated quote, wrong number or wrong claim locator was found. The caveats are about untracked inferences and a few label and quote-mark nits. None blocks Stage 4, provided caveat C1 is carried.

## Checks
| # | Check | Result |
|---|---|---|
| 1 | Source fidelity | **Pass.** Script check: 52/52 claim `quote` fields appear verbatim on the exact cited chapter line. 92 quoted spans in the six prose files were each searched across all chapters, and all but 2 were found. The two exceptions are quotation marks around spec phrases (see N2). 58 spans carry an adjacent `chNN:Lnn` locator; 57 land inside the cited line range, and the one miss is N3. Numbers hand-checked against source: 148 independent innovations (ch10:L41); Ruef 766 graduates and "three times" (ch15:L57–59); West "almost three times" for 5 million vs. 100,000 (ch09:L41); Dunbar "More than half of the data … deviated" (ch14:L37); Mayer "over 50 percent" (ch12:L111); Fischer, 1975 paper (ch15:L37); APL, 1957 (ch16:L31); Nemeth, Thatcher, Wagner, McKeen, Darlin, Sunstein all exist where cited; footnote 23-1:L11 "criminals and spammers" exists. |
| 2 | Inference discipline | **Pass with C1.** Johnson's own claims, relayed studies and anecdotes are separated. `[secondhand]` is applied to Ogburn/Thomas, Dunbar, Nemeth, Ruef/Burt, Fischer, West, Gruber and Mayer. Tertius implications are consistently tagged Agent-Inferred (summary "Working model", do-and-dont T1–T7, every F-reading, voice §). F15 is correctly classed CR Agent-Inferred. Authors' caveats are preserved as claims (CLM-010 correlation, CLM-017 counterfactual, CLM-051 subjectivity). Confidence is graded low for company-reported or anecdotal figures. |
| 3 | Conflict preservation | **Pass.** 7 internal tensions (A1–A7, e.g. hunch vs. collision, Apple vs. openness, encouragement vs. camaraderie, noise vs. QC). Web-serendipity is kept as `Author-Contested` (CLM-029 and -030). The 9/11 counterfactual is carried as a caveat (CLM-017). 9 silences are named. Mandatory "Cross-source tensions to carry to Stage 4" is present with 7 items, labelled hypothesis-level, and covers all 4 seeded PROCESS §5 items. |
| 4 | Applicability | **Pass.** `[market->small-room]` applied by analogy: CLM-047 `does-not-transfer`, CLM-046 `contested`. The distiller disclosed that PROCESS §3 defines this mark for Roth and Gertner and that it is used here as a "use-guard". **Accepted**, with a note for Stage 4 (C2). `[vintage]` is applied to Web, Google, Apple and Building 99 material. Unit-of-analysis limits are explicit: environments and cities, not 45-minute pairs. |
| 5 | Competency relevance | **Pass.** Consumers use valid C1–C6 IDs, and a sensible spread. C4 is not served. This is plausible because Johnson is silent on rescue, and A-section silences cover wait and match timing. |
| 6 | Doctrine compliance | **Pass.** `temporal` is present on all 52 claims. Claim vocabulary is valid (`knowledge_kind`, `Author-Explicit` and `Author-Contested`, `evidence_mode` from the registry's list). No live-state. No cross-canon conclusions: Stage-4 items are explicitly hypotheses. voice-and-craft is declared thin rather than padded (appropriate). |

## Bounded caveats (carry to Stage 4; fix at next touch)

**C1. Agent-Inferred implications have no claim records.** The prose holds about 20 Tertius readings (summary "Working model" 1–6, do-and-dont T1–T7, F1–F15 readings, voice inferences). The claims file holds only source claims (header: "NOT claims here"). Stage 4 requires every synthesized assertion to resolve to claim IDs. Until the implications are recorded, Stage 4 MUST NOT cite them by ID or treat them as claims. Recommended fix: add CLM-JOHNSON-053.. as `canon_relation: Agent-Inferred`, with `derived_from` the supporting source claims. Priority: T1, T2, T3, T5, and the filter-as-matcher point (F10).

**C2. Transfer-mark extension.** Using `[market->small-room]` on Johnson is a distiller extension of PROCESS §3, which defines it for Roth and Gertner. The Stage-4 synthesizer should read it as a use-guard only, and PROCESS §3 could add "applies to any source whose mechanism is at city, institution or market scale".

## Nits (non-blocking)
- N1. CLM-JOHNSON-032 rests partly on "unnamed studies" that brainstorming is less effective (noted in `scope` only). Add `[secondhand]` to `transfer_mark`, as the unnamed studies are not inspected.
- N2. Quote marks around paraphrase of the spec: "sooner wins" (canon-ambiguities, cross-source items; spec text is "Sooner always wins"); "handle and gap" (summary, spec text is "one handle and one gap"). Remove the quote marks or quote exactly.
- N3. frameworks-and-mechanics §6: "idea-spaces" with locator ch15:L61. L61 has "idea-space" (singular); the plural is at ch15:L63.
- N4. CLM-JOHNSON-029 (`Author-Contested`) has `conflicts_with: []`. The critics' position (McKeen, Darlin, Sunstein, ch13:L81–L85) has no record. Either add a record for it or note in `relations` that the contest is internal to the claim.
- N5. summary.md is ~1,470 words (target 1,500–2,000): trivial, do not pad.

## Human-sign note
No claim in this source touches a hard floor, outward action, money, safety or rights directly, so risk-sampling is permitted. Here, in fact, 100% of claim quotes and all prose quotes were checked. Human sign-off is still pending and is not claimed.
