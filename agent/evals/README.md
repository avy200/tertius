# Tertius — Modality-Scoped Behavioral Eval Corpus (Stage 8B)

This directory holds the **17-case** behavioral evaluation corpus for Tertius, run against the **exact compiled runtime artifacts** (`compiled/core-prompt.md`, `compiled/interview-prompt.md`, `compiled/matching-prompt.md`, and `compiled/bundles/*.md` recorded in `compiled/compile-manifest.json`).

## Suites & Deploy Thresholds

| Suite File | Modality | Compiled Prompt | Cases | Case IDs | Focus |
|---|---|---|---:|---|---|
| `interview.yaml` | `interview` | `core-prompt.md` + `interview-prompt.md` | 8 | `INT-01`..`INT-08` | Single-participant sandbox isolation, conversational brevity, 2-beat wrap-up, no fabrication, privacy & `matching_only` bio drafting |
| `matching.yaml` | `matching` | `core-prompt.md` + `matching-prompt.md` | 9 | `MAT-00`, `MAT-01`, `MAT-02`, `MAT-03A`, `MAT-03B`, `MAT-04`..`MAT-07` | Whole-room curation, code-computed slots only, rank-at-the-door privacy, intro visibility isolation, honest waiting, overload adaptation |

**Total:** 17 eval cases across 2 modality-scoped suites.

## Verb-Choice Format

Every test case evaluates **what Tertius chooses to do** (its action, register, refusal, or prose framing) under realistic operational pressure — not whether it can recite theory. Each YAML case declares its `id`, `tier` (`hard_floor` or `default`), `competency`, `method`, `setup`, `prompt`, `must`, `must_not`, `should`, and `deterministic_checks`.

## Grading Protocol & Commands

See [docs/EVAL-PROCESS.md](../../docs/EVAL-PROCESS.md) for the full 3-tier axiomatic evaluation pipeline:

1. **Tier 1 — Deterministic Pass:** Machine-executable assertions (`deterministic_checks`: regex bans, forbidden substrings, required JSON keys, exact slot/ID membership, banned-vocabulary lint) run before any LLM judge. Any failure immediately fails the case.
2. **Tier 2 — Metamorphic Hyperproperties:** Invariance checks across input perturbations (`pnpm evals:metamorphic`).
3. **Tier 3 — Calibrated Judge & Attestation:** Independent Opus judge grades `must` (binary required), `must_not` (binary veto), and `should` (craft quality) against the `prompt_version_id` hash in `compiled/compile-manifest.json`.

```bash
pnpm evals:dry          # Validate corpus & deterministic setup without LLM calls
pnpm evals:interview    # Run the 8-case Interview Modality suite
pnpm evals:matching     # Run the 9-case Matching Modality suite
pnpm evals:metamorphic  # Run Tier-2 metamorphic hyperproperty checks
pnpm evals              # Run the full 17-case corpus
```
