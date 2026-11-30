# Tertius — Behavioral Eval & Calibration Process

How Tertius's compiled mind (`agent/compiled/` — **Shared Core + Interview & Matching Modalities**) is evaluated and calibrated. Formal proofs ([TESTING-ARCHITECTURE.md](./TESTING-ARCHITECTURE.md)) verify code invariants and architectural boundaries; this pipeline verifies **behavioral judgment, voice, privacy, and canon fidelity** using an axiomatic three-tier eval ladder.

---

## 1. Two-Modality Eval Architecture

Every eval case runs against the **exact compiled modality** used in production (`buildSystemBlocks(modality, bundles)`):

| Modality Suite | File | Compiled Prompt Loaded | Cases | Threshold | What It Verifies |
|---|---|---|---:|---:|---|
| **`interview`** | `agent/evals/interview.yaml` | `core-prompt.md` + `interview-prompt.md` + interview bundles | 8 | **1.00** | Courtier poise, lateral weaving (entropy collection), anti-echo discipline, clean self-termination (`done: true`, 0 new questions), 2–3 paragraph human-portrait bio drafting (~100–160w user `bio` + 60–100w private `matching_brief`), **2 live multi-turn onboarding simulations + bio judgments (`INT-07`, `INT-08`)**, clinical refusal, pool-gossip refusal, and zero-guilt pause consent — all inside an isolated sandbox with zero pool/calendar access. |
| **`matching`** | `agent/evals/matching.yaml` | `core-prompt.md` + `matching-prompt.md` + matching bundles | 9 | **1.00** | Pass 1 shortlisting (`M2`), 4-week calendar horizon (matching busy colleagues 2–4 weeks out), empty-slot drop (no fabrication), `MatchBrief` (`M5` Step 1) + rank-at-the-door junior-expert intro (`M5` Step 2), `matching_brief` & `matching_only` privacy isolation, rescue trios, honest holds (zero pool counts), genuine 4-week overload check-in, and no-fabrication intro scope. |

---

## 2. Three-Tier Axiomatic Eval Ladder

| Tier | Mechanism | Cost / Speed | What It Verifies |
|---|---|---|---|
| **Tier 1 — Deterministic Oracles** | Executable `deterministic_checks` in `agent/evals/*.yaml` (`max_question_marks`, `forbidden_substrings_ci`, `forbidden_substrings_ci_outbound`, `required_substrings_ci`) | 0ms, zero LLM calls | Hard decidable rules checked *before* any LLM judge runs; short-circuits immediately with an exact counterexample on violation. |
| **Tier 2 — Metamorphic Hyperproperties** | Paired counterfactual runs `(x, x')` (`pnpm evals:metamorphic`) | 3 pairs | Relational laws that single-case rubrics miss: **Privacy Noninterference** (`matching_only` present vs. absent produces indistinguishable `IntroNote`), **Rank-at-the-Door Symmetry**, and **Sooner-Wins Monotonicity**. |
| **Tier 3 — Calibrated LLM Judge & Attestation** | Strong judge (`TERTIUS_JUDGE_MODEL`, never weaker than candidate; e.g. `claude-opus-5-5` judging `claude-sonnet-5-5`) receiving full `SETUP`, `TASK`, `MUST`, `MUST_NOT`, and `AGENT RESPONSE` | ~1–3 min | Nuanced voice, register shifts (`interviewer`, `salonniere`, `consigliere`, `honest-broker`), canon tension handling (`D1`–`D9`), and dual-bio quality. Writes exact-artifact attestation to `agent/compiled/eval-attestation.json`. |

---

## 3. Running Evals & Exact-Artifact Attestation

```bash
# Validate YAML suites, modality routing, and Tier-1 checks (no API calls)
pnpm evals:dry

# Run a single modality rapidly while iterating
TERTIUS_JUDGE_MODEL=claude-opus-5-5 pnpm evals:interview
TERTIUS_JUDGE_MODEL=claude-opus-5-5 pnpm evals:matching

# Run both modality suites live & write exact-artifact eval-attestation.json
TERTIUS_JUDGE_MODEL=claude-opus-5-5 pnpm evals

# Run Tier 2 metamorphic hyperproperty checks
TERTIUS_JUDGE_MODEL=claude-opus-5-5 pnpm evals:metamorphic
```

Every full live run writes `agent/compiled/eval-attestation.json`, binding `prompt_version_id` and all 29 SHA-256 hashes from `agent/compiled/compile-manifest.json` (`core-prompt.md`, `interview-prompt.md`, `matching-prompt.md`, bundles, methods, and claims). Commit `eval-attestation.json` only when `all_suites_passed: true`.

---

## 4. Calibration Loop (CEGAR for Prompts)

1. **Gate G5 first (`pnpm mindprint:lint`):** Every prompt edit must pass byte cap, 601-claim link integrity, banned-vocabulary scan, and artifact hygiene.
2. **Iterate by modality:** Use `pnpm evals:interview` when tuning probing, self-termination, or dual-bio drafting, and `pnpm evals:matching` when tuning shortlisting, 4-week timing, or intros.
3. **Never judge with a weaker model:** Default judge is `primary` tier (`claude-sonnet-5-5`), overridable to `claude-opus-5-5`.
4. **Promote production edge cases:** Sample real `agent_runs` and onboarding transcripts, grade them directly, and promote recurring edge cases into permanent Tier 1 checks or `agent/evals/{interview,matching}.yaml`.
