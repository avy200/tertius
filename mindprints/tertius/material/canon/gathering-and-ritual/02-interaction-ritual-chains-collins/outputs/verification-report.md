# Verification Report: gathering-and-ritual/02-interaction-ritual-chains-collins (Gate G2)

**Verifier:** verifier-2 (maker != verifier).
**Source:** `source/clean/chapters/` and `source/clean/integrity-report.md` read directly.
**Audited:** all 6 files in `outputs/` and `knowledge/claims/02-interaction-ritual-chains-collins.yaml` (62 claims: `CLM-COLLINS-001..062`).

## Verdict: ACCEPTED

Fidelity, epistemic discipline (theory vs. secondhand evidence vs. 2004-vintage hypotheses), transfer-mark hygiene, and conflict preservation are all clean. Zero blocking defects.

## Independent mechanical checks

- **YAML claim quotes:** 62 of 62 `quote` fields verified as exact verbatim substrings of the cited single-file `<chapter-filename>:L<line>` (0 misses, 0 wrong file, 0 line mismatch).
- **Prose quotes:** 98 of 98 curly-quoted spans (≥12 chars) across all 6 outputs verified verbatim against `source/clean/chapters/` (0 misses).
- **Transfer marks & quarantine:** 62 of 62 claims carry `[event->chat: clean|contested|does-not-transfer]`. Both `does-not-transfer` claims (`CLM-COLLINS-050` 9/11 crisis crowds; `CLM-COLLINS-053` Part II sexual/tobacco domains) carry `consumers: []`.
- **Reliability & inference flags:** 13 claims marked `secondhand: true`, 4 claims marked `vintage: true`, and 7 standalone inference/scope records (`CLM-COLLINS-056..061` `Agent-Inferred`, `CLM-COLLINS-062` `Agent-Original`).
- **Integrity report:** `PASS with caveats` (31 figures omitted as `[image: img]`, 8 tables flattened, inline endnote numbers without superscripts). All claims rest strictly on surviving prose.

## V2 checks

| Check | Result |
|---|---|
| Source fidelity | Pass. 62/62 YAML quotes on exact lines; 98/98 prose quotes verified; author caveats (reinterpretation outside original frames `12-chapter-2.md:L133`, "In lieu of systematic evidence" `L71`, unmeasured EE decay `14-chapter-4.md:L69`, US/UK English sample `12-chapter-2.md:L539`) faithfully preserved. |
| Inference discipline | Pass. Theory propositions, secondhand empirical relays, 2004-vintage media hypotheses, and `Agent-Inferred` Tertius operational rules are cleanly separated across YAML and all 6 prose outputs. |
| Conflict preservation | Pass. 8 internal tensions/limits (`A-01`–`A-08`, including homophily vs. EE-complementarity vs. equal-matchup, and informal-effort vs. forced-ritual) preserved without resolution. Mandatory closing section "Cross-source tensions to carry to Stage 4" has 7 neutral questions with zero premature conclusions. |
| Applicability | Pass. Registered `[event->chat]` mark applied to 62/62 claims; Part II non-transferable domains cleanly quarantined. |
| Competency relevance | Pass. All active claims map `consumers` to `C1`–`C6`; quarantined claims have `consumers: []`. |
| Doctrine compliance | Pass. `voice-and-craft.md` properly follows the locked thin-slot convention; `failure-modes.md` uses all 4 V2 axes + transfer marks; zero fabricated quotes or silent resolutions. |

## Carried-forward notes (non-blocking)

1. **Unread back-matter (`21-notes.md`, `22-references.md`, `23-index.md`):** Explicitly disclosed in `summary.md` and `canon-ambiguities.md` A-08; all relayed empirical studies carry `[secondhand]` accordingly.
2. **Dropped EPUB figures:** 31 `[image: img]` figures (including core causal diagrams `2.1`, `4.1–4.4`, `7.1`, `9.1–9.2`) were not extracted; `frameworks-and-mechanics.md` F1 explicitly notes that its ASCII diagram is reconstructed from prose.
3. **Stage-4 schema alignment:** If Stage 4 standardizes `temporal` or controlled `evidence_mode` enums across all claim files, align Collins's YAML in that pass.
