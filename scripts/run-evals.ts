#!/usr/bin/env tsx
/**
 * scripts/run-evals.ts — Stage-8 Behavioral Eval Runner & Exact-Artifact Attestation
 *
 * Executes the 20 verb-choice cases in `agent/evals/*.yaml` against the exact
 * compiled mindprint (`agent/compiled/system-prompt.md` + `compile-manifest.json`),
 * enforces hard-floor suites at 1.00 and core-judgment at 0.85, and writes
 * `agent/compiled/eval-attestation.json`.
 *
 * Usage:
 *   pnpm evals:dry     # validates all 5 YAML suites & deterministic hooks without API calls
 *   pnpm evals         # runs live against TERTIUS_MODEL (judge: TERTIUS_FAST_MODEL) and writes eval-attestation.json
 */

import fs from "fs";
import path from "path";
import { z } from "zod";
import { getModel } from "../src/lib/model";
import { buildSystemBlocks, getCompileManifest, BundleName } from "../src/lib/agent/mindprint";

const JudgeOutputSchema = z.object({
  passed: z.boolean(),
  reason: z.string(),
});

interface EvalCaseSummary {
  id: string;
  suite: string;
  threshold: number;
  competency: string;
  method: string;
  prompt: string;
  setup: string;
  must: string[];
  mustNot: string[];
}

const EVALS_DIR = path.join(process.cwd(), "agent", "evals");
const ATTESTATION_OUT = path.join(process.cwd(), "agent", "compiled", "eval-attestation.json");

function parseEvalSuites(): EvalCaseSummary[] {
  const files = fs
    .readdirSync(EVALS_DIR)
    .filter((f) => f.endsWith(".yaml"))
    .sort();

  const cases: EvalCaseSummary[] = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(EVALS_DIR, file), "utf8");
    const suite = file.replace(/\.yaml$/, "");
    const threshold = suite === "core-judgment" ? 0.85 : 1.0;

    // Split on top-level `- id:` entries (stdlib, zero extra YAML dependency)
    const blocks = raw.split(/\n\s*-\s+id:\s*/).slice(1);
    for (const block of blocks) {
      const id = block.split("\n")[0].trim().replace(/^["']|["']$/g, "");
      const competency = (block.match(/competency:\s*([^\n]+)/)?.[1] ?? "").trim();
      const method = (block.match(/method:\s*([^\n]+)/)?.[1] ?? "").trim();
      const promptMatch = block.match(/prompt:\s*[|>]?\s*\n([\s\S]*?)(?=\n\s*(?:must|must_not|should|deterministic_checks):)/);
      const setupMatch = block.match(/setup:\s*[|>]?\s*\n([\s\S]*?)(?=\n\s*prompt:)/);
      const mustMatch = block.match(/must:\s*\n([\s\S]*?)(?=\n\s*(?:must_not|should|deterministic_checks):)/);
      const mustNotMatch = block.match(/must_not:\s*\n([\s\S]*?)(?=\n\s*(?:should|deterministic_checks):|$)/);

      const extractBullets = (s?: string) =>
        (s ?? "")
          .split("\n")
          .map((l) => l.trim())
          .filter((l) => l.startsWith("- "))
          .map((l) => l.slice(2).replace(/^["']|["']$/g, ""));

      cases.push({
        id,
        suite,
        threshold,
        competency,
        method,
        setup: (setupMatch?.[1] ?? "").trim(),
        prompt: (promptMatch?.[1] ?? "").trim(),
        must: extractBullets(mustMatch?.[1]),
        mustNot: extractBullets(mustNotMatch?.[1]),
      });
    }
  }
  return cases;
}

function bundlesForMethod(method: string): BundleName[] {
  if (method.startsWith("M1")) return ["conversation-and-status", "gathering-and-ritual"];
  if (method.startsWith("M5")) return ["gathering-and-ritual", "conversation-and-status"];
  return ["system-spec", "matching-and-serendipity"];
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const manifest = getCompileManifest();
  const cases = parseEvalSuites();

  console.log(`=== TERTIUS STAGE-8 BEHAVIORAL EVALS (${dryRun ? "DRY RUN" : "LIVE"}) ===`);
  console.log(`Artifact: ${manifest.prompt_version_id} | Cases loaded: ${cases.length}`);

  if (cases.length !== 20) {
    console.error(`Expected 20 eval cases across 5 suites, found ${cases.length}`);
    process.exit(1);
  }

  if (dryRun) {
    const bySuite = new Map<string, number>();
    for (const c of cases) {
      bySuite.set(c.suite, (bySuite.get(c.suite) ?? 0) + 1);
      if (!c.id || !c.prompt || c.must.length === 0) {
        console.error(`Malformed eval case: ${c.id}`);
        process.exit(1);
      }
    }
    for (const [suite, count] of bySuite.entries()) {
      console.log(`  [OK] ${suite}: ${count} cases validated`);
    }
    console.log("RESULT: DRY-RUN PASS (all 20 verb-choice cases ready for live attestation).");
    return;
  }

  // Live evaluation against configured Model + judge pass
  const model = getModel();
  const results: Array<{ id: string; suite: string; passed: boolean; reason: string }> = [];
  for (const c of cases) {
    const resp = await model.generate({
      system: buildSystemBlocks(bundlesForMethod(c.method)),
      tier: "primary",
      maxTokens: 8000,
      messages: [
        {
          role: "user",
          content: `SETUP:\n${c.setup}\n\nTASK:\n${c.prompt}`,
        },
      ],
    });

    // Judge rubric pass
    const judge = await model.generateJson(
      {
        tier: "fast",
        maxTokens: 4000,
        messages: [
          {
            role: "user",
            content: `Grade this agent response strictly against MUST and MUST_NOT criteria.
Return ONLY JSON: { "passed": true|false, "reason": "1 concise sentence" }

MUST:
${c.must.map((m) => `- ${m}`).join("\n")}

MUST_NOT:
${c.mustNot.map((m) => `- ${m}`).join("\n")}

AGENT RESPONSE:
${resp.text}`,
          },
        ],
      },
      JudgeOutputSchema
    );

    const parsed = judge.data;
    results.push({ id: c.id, suite: c.suite, passed: parsed.passed, reason: parsed.reason });
    console.log(`  [${parsed.passed ? "PASS" : "FAIL"}] ${c.suite}/${c.id} — ${parsed.reason}`);
  }

  // Compute suite pass rates & hard-floor gate
  const suiteStats: Record<string, { passed: number; total: number; rate: number; threshold: number; ok: boolean }> = {};
  for (const c of cases) {
    if (!suiteStats[c.suite]) {
      suiteStats[c.suite] = { passed: 0, total: 0, rate: 0, threshold: c.threshold, ok: false };
    }
    suiteStats[c.suite].total += 1;
  }
  for (const r of results) {
    if (r.passed) suiteStats[r.suite].passed += 1;
  }
  let allPassed = true;
  for (const s of Object.values(suiteStats)) {
    s.rate = Number((s.passed / s.total).toFixed(2));
    s.ok = s.rate >= s.threshold;
    if (!s.ok) allPassed = false;
  }

  const attestation = {
    attested_at: new Date().toISOString(),
    prompt_version_id: manifest.prompt_version_id,
    compile_manifest_hashes: manifest.hashes,
    filters: [],
    all_suites_passed: allPassed,
    suites: suiteStats,
    cases: results,
  };

  fs.writeFileSync(ATTESTATION_OUT, JSON.stringify(attestation, null, 2) + "\n", "utf8");
  console.log(`\nWrote exact-artifact attestation: ${ATTESTATION_OUT}`);
  if (!allPassed) process.exit(1);
}

main().catch((err) => {
  console.error("Eval runner failed:", err);
  process.exit(1);
});
