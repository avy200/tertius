# Verification Report: gathering-and-ritual/01-the-art-of-gathering-parker (Gate G2)

**Verifier:** verifier-2 (maker != verifier).
**Source:** `source/clean/chapters/` and `source/clean/integrity-report.md` read directly.
**Audited:** all 6 files in `outputs/` and `knowledge/claims/01-the-art-of-gathering-parker.yaml` (61 claims: `CLM-PARKER-001..061`).

## Verdict: ACCEPTED WITH BOUNDED CAVEAT

Fidelity, inference discipline, and conflict preservation are all strong. Zero fabricated quotes, zero misstated numbers, and zero blocking defects. Four minor non-blocking caveats are logged below for Stage 4 awareness or next touch.

## Independent mechanical checks

- **Claim quotes:** 61 of 61 `quote` fields verified verbatim against `source/clean/chapters/` (smart-quote and italic-asterisk normalized). Zero misses. Two multi-file/whole-book locators (`CLM-PARKER-060`, `CLM-PARKER-061`) hold their quote in the second cited file.
- **Prose quotes:** 158 quoted spans across all 6 outputs verified verbatim against `source/clean/chapters/` (the 5 non-matching spans were editorial scare quotes or a negative example, `"you both like coffee"`, not attributed to Parker).
- **Section headings:** All cited headings match the chapter markdown headings verbatim (3 in ch07 omit italic asterisks around `*SOMETHING*`).
- **Load-bearing numbers & facts:** Spot-checked directly against chapter text — all match: 15,000 guests (Dîner en Blanc, ch10 L87–89), ~30 seconds / 3–4 items (Thurston, ch11 L323), 45 minutes (Parker's own dinner, ch09 L287), 2001 Johns Hopkins 35% reduction (ch11 L327), 150 phone checks/day (ch10 L195), 90 percent rule (ch11 L45), size numbers 6 / 8–12 / 12–15 / 30 / 100–150 + Dunbar (ch08 L117–127), Lucent–Alcatel Château Principle (ch08 L177–195), and "small talk" occurring exactly once in the body (ch12 L191).
- **Integrity report:** `PASS with caveats` (inline note numbers flattened from superscripts, 2 tables flattened, 9 images alt-text only). No claim depends on flattened tables or images.

## V2 checks

| Check | Result |
|---|---|
| Source fidelity | Pass. 61/61 claim quotes, 158/158 prose quotes, all headings, and all spot-checked numbers match `source/clean/chapters/`. |
| Inference discipline | Pass. Tertius implications (`CLM-PARKER-056..060`) and scope/absence observation (`CLM-PARKER-061`) are explicitly tagged `Agent-Inferred` / `Agent-Original` in YAML and `[AI]` / `[Agent-Inferred]` in prose. `[secondhand]` is properly flagged on Meetup, Johns Hopkins 35%, 150 phone checks/day, Dunbar, and first/last-5% memory claims. |
| Conflict preservation | Pass. `canon-ambiguities.md` preserves 9 internal tensions/gaps (`A-01`–`A-09`) without resolving them (including exclusion vs. porous-boundary carve-out, generous vs. ungenerous authority, depth vs. third-party disclosure harm, Dîner en Blanc backlash, Château Principle single-cause `Author-Contested` `CLM-PARKER-018`, non-existent "15 ways" list, and closing exceptions). Mandatory closing section "Cross-source tensions to carry to Stage 4" is present with 8 neutral tensions and no premature resolution. |
| Applicability | Pass. Explicitly documents that no registered transfer mark fits Parker, carries applicability in `scope` and `[event-scale]` tags, and proposes candidate `[event->chat]` to the coordinator without applying it unilaterally. |
| Competency relevance | Pass. All 61 claims map `consumers` to `C1`–`C6`. |
| Doctrine compliance | Pass. No silent resolution, no fabricated quotes, no cross-canon conclusions at Stage 3 (Stage-4 items avoid characterizing unread sources). |

## Bounded caveats (non-blocking)

1. **No line numbers in locators:** Locators use `[chapter · section heading]` (and `chapter.md § Heading` in YAML) rather than `Lnn` line numbers. Headings are exact and quotes verify verbatim, so non-blocking; adding line numbers at next touch would speed mechanical re-checks.
2. **Multi-file locators on `CLM-PARKER-060` and `CLM-PARKER-061`:** Both cite two files (or `whole book`) while the verbatim `quote` comes from the second file (`11-...` and `12-...`). Non-blocking; note which file holds the quote if touched.
3. **`secondhand: true` boolean consistency:** `CLM-PARKER-005` (Meetup), `033` (150 phone checks), and `043` (Johns Hopkins 35%) set `secondhand: true`, while `CLM-PARKER-016` (Dunbar) and `040` (first/last 5% memory) record `[secondhand]` in `scope` without the boolean because the primary claim is Parker's own assertion. Reasonable, noted for Stage-4 query consistency.
4. **Read-depth caveat (carried forward):** Per distiller handoff (#31), ch06–08 and 10–14 were read closely (ch07, 09, 11–13 near-fully), while some middle sections of ch08 Part 2, ch10 (Dîner en Blanc/Ishihara), and ch14 (Seeds of Peace/Finding the Thread) were skimmed and not used for claims. No claim rests on unread text.
5. **Candidate transfer mark `[event->chat]`:** Proposed in `canon-ambiguities.md` for coordinator decision before Stage 4 (not applied here).
