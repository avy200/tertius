# Tertius — System Spec (Top Level)

- **Author:** Tertius team
- **Track:** `system-spec` (distill track 1 of 4) — entry `01-system-spec` (global distill position 1 of 11)
- **Kind:** spec
- **Source:** `material/Tertius — System Spec (Top Level).md` (repo-relative; copied to `source/raw/`)

## Normalization

Markdown spec — no EPUB extraction. Quote/locate directly from the raw file by section heading.
`outputs/` and `knowledge/claims/` belong to spec-distiller; the normalizer does not write there.

## Ingest notes

> Platform-spec exception: distilled FIRST. Operational ground truth; on system/policy facts the spec wins over craft canon. Not an EPUB: no normalization; README only. Do not touch outputs/ or knowledge/claims/ from the normalizer.

## Brief (questions only)

Distill by answering from this source alone; do not import conclusions from other canon at Stage 3.

1. What are the hard invariants enforced by deterministic code (domain.ts, Postgres) versus what is left to model judgment?
2. What exactly does the model receive as input and what actions may it return? What can it never mutate directly?
3. How does the two-pass matching flow work (Shortlist / Decide / Rescue), and what does each pass decide?
4. What are the visibility flags on profile fields, and which fields may reach another participant, an intro note, or a notification?
5. How are time, availability, the 15-minute New York grid, and slot intersection handled, and who computes them?
6. What are the match states, confirmation rules, expiry/decline behavior, and rate limits?
7. How are Herald Square cafes selected, and what is the model's role (if any) in venue or calendar choices?
8. What does the spec say about the notebook, feedback (spark score, who-else), and overload handling?
9. Where does the spec say Tertius must refuse, abstain, hold, or stay silent?

## Rules in force

- Quote law: every load-bearing quote verified against `source/clean/` with chapter/section locator; otherwise paraphrase.
- Preserve author-contested points; record cross-source tensions for Stage 4 only.
- Apply local transfer marks from `docs/MINDPRINT-PROCESS.md` §3.
