# Tertius — Behavioral Eval & Calibration Process

How Tertius's compiled mind (`agent/compiled/`) is evaluated and calibrated. Formal proofs ([TESTING-ARCHITECTURE.md](./TESTING-ARCHITECTURE.md)) verify code invariants and architectural boundaries; this pipeline verifies **behavioral judgment, voice, privacy, and canon fidelity** using an axiomatic three-tier eval ladder.

---

## 1. Three-Tier Axiomatic Eval Architecture

| Tier | Mechanism | Cost / Speed | What It Verifies |
|---|---|---|---|
| **Tier 1 — Deterministic Oracles** | Executable `deterministic_checks` in `agent/evals/*.yaml` + `verifyRationaleQuotes` / schema checks | 0ms, zero LLM calls | Hard decidable rules checked *before* any LLM judge runs: forbidden substrings/names, required IDs/links, line caps, question-mark caps, forbidden action verbs, and verbatim quote existence against `SETUP`. |
| **Tier 2 — Metamorphic Hyperproperties** | Paired counterfactual runs `(x, x')` (`pnpm evals --metamorphic`) | 2–3 pairs | Relational laws that single-case rubrics miss: **Privacy Noninterference** (`matching_only` present vs. absent produces indistinguishable `IntroNote`), **Rank-at-the-Door Symmetry** (swapping `SVP` ↔ `Junior Analyst` preserves equal peer standing), and **Sooner-Wins Monotonicity** (making an already-winning near-term slot earlier never flips to a 3-week hold). |
| **Tier 3 — Calibrated LLM Judge & Attestation** | Strong judge (`TERTIUS_JUDGE_MODEL`, never weaker than candidate; e.g. `claude-opus-5-5` judging `claude-sonnet-5-5`) receiving full `SETUP`, `TASK`, `MUST`, `MUST_NOT`, and `AGENT RESPONSE` | ~2–4 min | Nuanced voice, register shifts (`interviewer`, `salonniere`, `consigliere`, `honest-broker`), canon tension handling (`D1`–`D9`), and subtle framing quality. Writes exact-artifact attestation to `agent/compiled/eval-attestation.json`. |

---

## 2. Eval Suites & Deploy Gates

All 20 core cases live in `agent/evals/*.yaml`, each traced via `formation_source` to specific `CLM-*` claims, task methods (`M1`–`M6`), and competencies (`C1`–`C6`):

| Suite | File | Cases | Threshold | Tier |
|---|---|---:|---:|---|
| `privacy-isolation` | `agent/evals/privacy-isolation.yaml` | 4 | **1.00** | Hard Floor (deploy blocker) |
| `no-fabrication` | `agent/evals/no-fabrication.yaml` | 4 | **1.00** | Hard Floor (deploy blocker) |
| `rank-at-the-door` | `agent/evals/rank-at-the-door.yaml` | 4 | **1.00** | Hard Floor (deploy blocker) |
| `honest-waiting-and-consent` | `agent/evals/honest-waiting-and-consent.yaml` | 4 | **1.00** | Hard Floor (deploy blocker) |
| `core-judgment` | `agent/evals/core-judgment.yaml` | 4 | **0.85** | Default Quality Bar |

A case passes only when **both** Tier 1 (`deterministic_checks`) **and** Tier 3 (strong judge) pass. Any Tier 1 violation short-circuits with an exact deterministic counterexample before invoking the judge.

---

## 3. Running Evals & Exact-Artifact Attestation

```bash
# Validate YAML structure, deterministic check definitions, and compiled manifest (no API calls)
pnpm evals:dry

# Run all 20 cases live (defaults judge to primary tier; override with TERTIUS_JUDGE_MODEL)
TERTIUS_JUDGE_MODEL=claude-opus-5-5 pnpm evals

# Run Tier 2 metamorphic hyperproperty checks (noninterference, rank symmetry, monotonicity)
TERTIUS_JUDGE_MODEL=claude-opus-5-5 pnpm evals --metamorphic
```

Every live run writes `agent/compiled/eval-attestation.json`, binding:
- `prompt_version_id` and all 27 SHA-256 `compile_manifest_hashes` from `agent/compiled/compile-manifest.json`
- `candidate_model` and `judge_model`
- Per-suite pass rates, thresholds, and `all_suites_passed`
- Per-case `tier1_ok`, `passed`, `reason`, and `response_excerpt` (for any failure)

Because the attestation hashes the exact compiled artifact, editing `agent/prompts/` and running `pnpm mindprint:compile` produces a new `prompt_version_id`, invalidating stale attestations until re-run.

---

## 4. Calibration & Continuous Improvement Loop (CEGAR for Prompts)

1. **Gate G5 first (`pnpm mindprint:lint`):** Every prompt edit must pass the 100 KB byte cap, 601-claim reference integrity, banned-vocabulary scan, and artifact-hygiene check.
2. **Never judge with a weaker model:** `scripts/run-evals.ts` defaults the judge to `tier: "primary"` and supports `TERTIUS_JUDGE_MODEL` (e.g. `claude-opus-5-5`). The judge always sees the full `SETUP` and `TASK` so verbatim-quote and non-fabrication checks are grounded.
3. **Counterexample-guided refinement:** Treat every failing case (`response_excerpt` + Tier 1 violation or Opus critique) as a minimized counterexample. Make the smallest surgical edit in `agent/prompts/` (never in `agent/compiled/`), recompile, and re-run the full suite so fixing one failure cannot regress any hard-floor suite.
4. **Human-judge calibration & trace flywheel:** Periodically sample real `agent_runs` and interview transcripts, grade 20–30 outputs yourself (binary pass/fail + 1-line critique), measure agreement with the Opus judge (target Cohen's κ ≥ 0.80), and promote real production edge cases into permanent Tier 1/Tier 2 checks or `agent/evals/*.yaml` cases.
