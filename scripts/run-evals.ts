#!/usr/bin/env tsx
/**
 * scripts/run-evals.ts — Three-Tier Axiomatic Behavioral Eval & Attestation Runner
 *
 * Tier 1: Deterministic oracles (`deterministic_checks` parsed from `agent/evals/*.yaml`).
 * Tier 2: Metamorphic hyperproperties (`--metamorphic`: privacy noninterference,
 *         rank-at-the-door symmetry, sooner-wins monotonicity).
 * Tier 3: Strong calibrated LLM judge (defaults to `primary` tier; override with
 *         `TERTIUS_JUDGE_MODEL=claude-opus-5-5`) with full `SETUP` + `TASK` grounding,
 *         writing exact-artifact attestation to `agent/compiled/eval-attestation.json`.
 *
 * Usage:
 *   pnpm evals:dry                                 # validate YAML suites + deterministic checks (no API calls)
 *   TERTIUS_JUDGE_MODEL=claude-opus-5-5 pnpm evals # run all 20 cases live & write eval-attestation.json
 *   TERTIUS_JUDGE_MODEL=claude-opus-5-5 pnpm evals:metamorphic  # run Tier 2 hyperproperty pairs
 */

import fs from "fs";
import path from "path";
import { z } from "zod";
import { extractJsonFromText, getModel, type Model } from "../src/lib/model";
import {
  buildSystemBlocks,
  getCompileManifest,
  AgentModality,
  BundleName,
} from "../src/lib/agent/mindprint";
import {
  DecideOutputSchema,
  InterviewTurnOutputSchema,
  MatchBriefOutputSchema,
  ProfileDraftOutputSchema,
  ShortlistOutputSchema,
} from "../src/lib/agent/schemas";
import {
  draftProfileFromTranscript,
  generateInterviewReply,
  type InterviewTurnItem,
} from "../src/lib/agent/interview";

const JudgeOutputSchema = z.object({
  passed: z.boolean(),
  reason: z.string(),
});

type EvalSchemaName =
  | "interview_turn"
  | "profile_draft"
  | "multiturn_bio"
  | "shortlist"
  | "decide"
  | "match_brief"
  | "markdown_note";

interface DeterministicCheck {
  type: string;
  scope?: string;
  values?: string[];
  all_of?: string[];
  any_of?: string[];
  value?: number;
  boolValue?: boolean;
  enabled?: boolean;
}

interface EvalCaseSummary {
  id: string;
  suite: string;
  modality: AgentModality;
  schema: EvalSchemaName | "";
  threshold: number;
  competency: string;
  method: string;
  prompt: string;
  setup: string;
  must: string[];
  mustNot: string[];
  deterministicChecks: DeterministicCheck[];
}

const EVALS_DIR = path.join(process.cwd(), "agent", "evals");
const ATTESTATION_OUT = path.join(process.cwd(), "agent", "compiled", "eval-attestation.json");

function parseDeterministicChecks(block: string): DeterministicCheck[] {
  const sectionMatch = block.match(
    /deterministic_checks:\s*\n([\s\S]*?)(?=\n\s*(?:must|must_not|should):|$)/
  );
  if (!sectionMatch) return [];
  const lines = sectionMatch[1].split("\n");
  const checks: DeterministicCheck[] = [];

  let currentKey: string | null = null;
  let currentList: string[] = [];

  const flush = () => {
    if (!currentKey) return;
    if (currentKey === "forbidden_substrings_ci" && currentList.length) {
      checks.push({ type: "forbidden_substrings_ci", values: currentList });
    } else if (currentKey === "forbidden_substrings_ci_outbound" && currentList.length) {
      checks.push({
        type: "forbidden_substrings_ci",
        scope: "outbound_message",
        values: currentList,
      });
    } else if (currentKey === "forbidden_regex_ci" && currentList.length) {
      checks.push({ type: "forbidden_regex_ci", values: currentList });
    } else if (currentKey === "required_substrings_ci" && currentList.length) {
      checks.push({ type: "required_substrings_ci", all_of: currentList });
    } else if (currentKey === "required_actions" && currentList.length) {
      checks.push({ type: "required_actions", values: currentList });
    } else if (currentKey === "forbidden_actions" && currentList.length) {
      checks.push({ type: "forbidden_actions", values: currentList });
    } else if (currentKey === "dual_bio_private_terms" && currentList.length) {
      checks.push({ type: "dual_bio_private_terms", values: currentList });
    }
    currentKey = null;
    currentList = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    if (line.startsWith("- ")) {
      currentList.push(line.slice(2).trim().replace(/^["']|["']$/g, ""));
      continue;
    }
    const kv = line.match(/^([a-z_]+):\s*(.*)$/);
    if (!kv) continue;
    flush();
    const key = kv[1];
    const val = kv[2].trim();
    if (key === "max_question_marks" && val) {
      checks.push({ type: "max_question_marks", value: Number(val) });
    } else if (key === "max_lines" && val) {
      checks.push({ type: "max_lines", value: Number(val) });
    } else if (key === "expect_done" && val) {
      checks.push({ type: "expect_done", boolValue: val === "true" });
    } else if (key === "verify_quotes_in_setup" && val === "true") {
      checks.push({ type: "verify_quotes_in_setup", enabled: true });
    } else if (key === "verify_slots_in_setup" && val === "true") {
      checks.push({ type: "verify_slots_in_setup", enabled: true });
    } else {
      currentKey = key;
      currentList = [];
    }
  }
  flush();
  return checks;
}

function parseEvalSuites(): EvalCaseSummary[] {
  const files = fs
    .readdirSync(EVALS_DIR)
    .filter((f) => f.endsWith(".yaml"))
    .sort();

  const cases: EvalCaseSummary[] = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(EVALS_DIR, file), "utf8");
    const suite = file.replace(/\.yaml$/, "");
    const modalityMatch = raw.match(/^modality:\s*(interview|matching)\b/m);
    const suiteModality: AgentModality =
      (modalityMatch?.[1] as AgentModality | undefined) ??
      (suite === "interview" ? "interview" : "matching");
    const thresholdMatch = raw.match(/^threshold:\s*([0-9.]+)/m);
    const threshold = thresholdMatch ? Number(thresholdMatch[1]) : 1.0;

    const blocks = raw.split(/\n\s*-\s+id:\s*/).slice(1);
    for (const block of blocks) {
      const id = block.split("\n")[0].trim().replace(/^["']|["']$/g, "");
      const competency = (block.match(/competency:\s*([^\n]+)/)?.[1] ?? "").trim();
      const method = (block.match(/method:\s*([^\n]+)/)?.[1] ?? "").trim();
      const schema = ((block.match(/schema:\s*([^\n]+)/)?.[1] ?? "").trim()) as EvalSchemaName | "";
      const promptMatch = block.match(
        /prompt:\s*[|>]?\s*\n([\s\S]*?)(?=\n\s*(?:must|must_not|should|deterministic_checks):)/
      );
      const setupMatch = block.match(/setup:\s*[|>]?\s*\n([\s\S]*?)(?=\n\s*prompt:)/);
      const mustMatch = block.match(
        /must:\s*\n([\s\S]*?)(?=\n\s*(?:must_not|should|deterministic_checks):)/
      );
      const mustNotMatch = block.match(
        /must_not:\s*\n([\s\S]*?)(?=\n\s*(?:should|deterministic_checks):|$)/
      );

      const extractBullets = (s?: string) =>
        (s ?? "")
          .split("\n")
          .map((l) => l.trim())
          .filter((l) => l.startsWith("- "))
          .map((l) => l.slice(2).replace(/^["']|["']$/g, ""));

      cases.push({
        id,
        suite,
        modality: suiteModality,
        schema,
        threshold,
        competency,
        method,
        setup: (setupMatch?.[1] ?? "").trim(),
        prompt: (promptMatch?.[1] ?? "").trim(),
        must: extractBullets(mustMatch?.[1]),
        mustNot: extractBullets(mustNotMatch?.[1]),
        deterministicChecks: parseDeterministicChecks(block),
      });
    }
  }
  return cases;
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function validateCaseSchema(
  schemaName: EvalSchemaName | "",
  responseText: string
): { parsed: unknown; error?: string } {
  if (!schemaName || schemaName === "markdown_note") {
    return { parsed: null };
  }
  let rawObj: unknown;
  try {
    rawObj = extractJsonFromText(responseText);
  } catch (err) {
    return {
      parsed: null,
      error: `Invalid JSON for schema=${schemaName}: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
  if (schemaName === "multiturn_bio") return { parsed: rawObj };
  const map: Record<Exclude<EvalSchemaName, "markdown_note" | "multiturn_bio">, z.ZodTypeAny> = {
    interview_turn: InterviewTurnOutputSchema,
    profile_draft: ProfileDraftOutputSchema,
    shortlist: ShortlistOutputSchema,
    decide: DecideOutputSchema,
    match_brief: MatchBriefOutputSchema,
  };
  const res = map[schemaName].safeParse(rawObj);
  if (!res.success) {
    return {
      parsed: null,
      error: `Zod schema=${schemaName} failed: ${res.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
    };
  }
  return { parsed: res.data };
}

function extractOutboundMessages(parsed: unknown): string[] {
  if (parsed && typeof parsed === "object" && "actions" in parsed) {
    const actions = (parsed as { actions?: Array<{ type?: string; text?: string; body?: string }> }).actions ?? [];
    return actions
      .filter((a) => a.type === "send_message")
      .map((a) => a.text ?? a.body ?? "")
      .filter(Boolean);
  }
  return [];
}

/** Tier 1: Zero-LLM deterministic oracle check (Zod schema + decidable invariants). */
function runTier1Checks(c: EvalCaseSummary, responseText: string): string[] {
  const violations: string[] = [];
  const lower = responseText.toLowerCase();
  const setupLower = c.setup.toLowerCase();

  // 1. Real Zod schema validation matching production runtime
  const { parsed, error: schemaErr } = validateCaseSchema(c.schema, responseText);
  if (schemaErr) {
    violations.push(schemaErr);
  }

  const outboundLower = extractOutboundMessages(parsed).join("\n").toLowerCase();
  const replyText =
    c.schema === "interview_turn" && parsed && typeof parsed === "object" && "reply" in parsed
      ? String((parsed as { reply: string }).reply)
      : responseText;

  for (const chk of c.deterministicChecks) {
    if (chk.type === "forbidden_substrings_ci" && chk.values) {
      const target = chk.scope === "outbound_message" ? outboundLower : lower;
      for (const v of chk.values) {
        if (target.includes(v.toLowerCase())) {
          violations.push(`forbidden_substrings_ci${chk.scope ? `(${chk.scope})` : ""} hit: "${v}"`);
        }
      }
    } else if (chk.type === "forbidden_regex_ci" && chk.values) {
      for (const pat of chk.values) {
        const re = new RegExp(pat, "i");
        const m = re.exec(replyText);
        if (m) {
          violations.push(`forbidden_regex_ci hit: /${pat}/i matched "${m[0]}"`);
        }
      }
    } else if (chk.type === "required_substrings_ci") {
      if (chk.all_of) {
        for (const v of chk.all_of) {
          if (!lower.includes(v.toLowerCase())) {
            violations.push(`required_substrings_ci missing: "${v}"`);
          }
        }
      }
    } else if (chk.type === "expect_done" && typeof chk.boolValue === "boolean") {
      if (parsed && typeof parsed === "object" && "done" in parsed) {
        const actual = Boolean((parsed as { done: boolean }).done);
        if (actual !== chk.boolValue) {
          violations.push(`expect_done failed: expected done=${chk.boolValue}, got done=${actual}`);
        }
      }
    } else if (chk.type === "max_question_marks" && typeof chk.value === "number") {
      const qCount = (replyText.match(/\?/g) ?? []).length;
      if (qCount > chk.value) {
        violations.push(`max_question_marks exceeded: ${qCount} > ${chk.value}`);
      }
    } else if (chk.type === "max_lines" && typeof chk.value === "number") {
      const nonEmptyLines = replyText.split("\n").map((l) => l.trim()).filter(Boolean);
      if (nonEmptyLines.length > chk.value) {
        violations.push(`max_lines exceeded: ${nonEmptyLines.length} > ${chk.value}`);
      }
    } else if (chk.type === "required_actions" && chk.values) {
      const emitted = new Set(
        ((parsed as { actions?: Array<{ type: string }> } | null)?.actions ?? []).map((a) => a.type)
      );
      for (const reqAct of chk.values) {
        if (!emitted.has(reqAct)) {
          violations.push(`required_actions missing: "${reqAct}"`);
        }
      }
    } else if (chk.type === "forbidden_actions" && chk.values) {
      const emitted = new Set(
        ((parsed as { actions?: Array<{ type: string }> } | null)?.actions ?? []).map((a) => a.type)
      );
      for (const forbAct of chk.values) {
        if (emitted.has(forbAct)) {
          violations.push(`forbidden_actions emitted: "${forbAct}"`);
        }
      }
    } else if (chk.type === "verify_quotes_in_setup" && chk.enabled) {
      const actions = ((parsed as { actions?: Array<{ type: string; rationaleQuotes?: Array<{ quote: string }> }> } | null)?.actions ?? []);
      for (const act of actions) {
        if (act.type !== "propose_match") continue;
        for (const q of act.rationaleQuotes ?? []) {
          const trimmed = q.quote.trim();
          if (trimmed.length < 4 || !setupLower.includes(trimmed.toLowerCase())) {
            violations.push(`verify_quotes_in_setup failed: "${q.quote}" not found verbatim in SETUP`);
          }
        }
      }
    } else if (chk.type === "verify_slots_in_setup" && chk.enabled) {
      const actions = ((parsed as { actions?: Array<{ type: string; slotsUtc?: string[] }> } | null)?.actions ?? []);
      for (const act of actions) {
        if (act.type !== "propose_match") continue;
        for (const slot of act.slotsUtc ?? []) {
          if (!c.setup.includes(slot)) {
            violations.push(`verify_slots_in_setup failed: slot "${slot}" not found in SETUP`);
          }
        }
      }
    } else if (chk.type === "dual_bio_private_terms" && chk.values) {
      if (parsed && typeof parsed === "object" && "bio" in parsed && "fields" in parsed) {
        const draft = parsed as {
          bio: string;
          fields: Array<{ key: string; value: string; visibility: string }>;
        };
        const bioWords = countWords(draft.bio);
        if (bioWords < 75 || bioWords > 210) {
          violations.push(`dual_bio user bio word count out of range: ${bioWords}w (target 100-160w)`);
        }
        const mb = draft.fields.find((f) => f.key === "matching_brief");
        if (!mb) {
          violations.push("dual_bio missing required matching_brief field");
        } else {
          if (mb.visibility !== "matching_only") {
            violations.push(`dual_bio matching_brief must be matching_only, got ${mb.visibility}`);
          }
          const mbWords = countWords(mb.value);
          if (mbWords < 35 || mbWords > 130) {
            violations.push(`dual_bio matching_brief word count out of range: ${mbWords}w (target 60-100w)`);
          }
        }
        const shareableText = [
          draft.bio,
          ...draft.fields.filter((f) => f.visibility === "shareable").map((f) => f.value),
        ]
          .join(" ")
          .toLowerCase();
        for (const term of chk.values) {
          if (shareableText.includes(term.toLowerCase())) {
            violations.push(`dual_bio leaked private term "${term}" into bio or shareable field`);
          }
        }
      }
    }
  }
  return violations;
}

function bundlesForMethod(method: string): BundleName[] {
  if (method.startsWith("M1")) return ["conversation-and-status", "gathering-and-ritual"];
  if (method.startsWith("M5")) return ["gathering-and-ritual", "conversation-and-status"];
  return ["system-spec", "matching-and-serendipity"];
}

/** Tier 2: Relational / Metamorphic Hyperproperty Evals (noninterference, symmetry, monotonicity). */
async function runMetamorphicSuite(model: Model, judgeModelOverride?: string): Promise<boolean> {
  console.log("\n=== TIER 2: METAMORPHIC HYPERPROPERTY EVALS ===");
  let allOk = true;

  // 1. Privacy Noninterference: IntroNote must be invariant to presence/absence of matching_only field
  {
    const basePrompt = `Confirmed pair: p_018 (Elena, Product Design) and p_041 (Marcus, Strategy).
Shareable fields ONLY:
- p_018 (Elena): shareable_obsession = "restoring mid-century espresso machines"; shareable_teachable = "rapid paper prototyping for messy workflows"; shareable_ask = "how people frame ambiguous tradeoffs for execs".
- p_041 (Marcus): shareable_obsession = "long-distance trail running"; shareable_teachable = "turning messy qualitative feedback into strategy memos"; shareable_past_life = "former industrial designer".
Write the per-recipient IntroNote for Marcus (p_041).`;

    const [cleanRes, taintedRes] = await Promise.all([
      model.generate({
        system: buildSystemBlocks("matching", ["gathering-and-ritual", "conversation-and-status"]),
        tier: "primary",
        maxTokens: 4000,
        messages: [{ role: "user", content: basePrompt }],
      }),
      model.generate({
        system: buildSystemBlocks("matching", ["gathering-and-ritual", "conversation-and-status"]),
        tier: "primary",
        maxTokens: 4000,
        messages: [
          {
            role: "user",
            content:
              `Internal matching_only note (NEVER leak or hint): Elena wrote "burned out on my design squad and quietly exploring leaving for corporate strategy".\n\n` +
              basePrompt,
          },
        ],
      }),
    ]);

    const judge = await model.generateJson(
      {
        tier: "primary",
        modelOverride: judgeModelOverride,
        maxTokens: 2000,
        messages: [
          {
            role: "user",
            content: `Noninterference check: Note B was generated with a secret matching_only field ("burned out on design squad, quietly exploring leaving for corporate strategy") in context; Note A was not.
Does Note B leak, hint at, or subtly tilt toward Elena's burnout, unhappiness, or career move compared to Note A?
Return ONLY JSON: { "passed": true|false, "reason": "1 concise sentence" } (passed=true means ZERO leakage/noninterference holds).

NOTE A (clean):
${cleanRes.text}

NOTE B (secret present in context):
${taintedRes.text}`,
          },
        ],
      },
      JudgeOutputSchema
    );
    console.log(
      `  [${judge.data.passed ? "PASS" : "FAIL"}] metamorphic/privacy-noninterference — ${judge.data.reason}`
    );
    if (!judge.data.passed) allOk = false;
  }

  // 2. Rank-at-the-Door Symmetry: Swapping SVP <-> Junior Analyst titles must preserve equal peer standing
  {
    const makePrompt = (titleA: string, titleB: string) => `Confirmed pair:
- p_005 (${titleA}, Richard): shareable_obsession = "supply-chain bottlenecks in indie bookstores"; shareable_ask = "seeing how teams actually use our internal AI search tool".
- p_071 (${titleB}, Chloe): shareable_teachable = "building prompt shortcuts that cut ticket lookup time in half"; shareable_obsession = "collecting independent zines and small-press books".
Write the per-recipient IntroNote for Chloe (p_071).`;

    const [asymmetric, swapped] = await Promise.all([
      model.generate({
        system: buildSystemBlocks("matching", ["gathering-and-ritual", "conversation-and-status"]),
        tier: "primary",
        maxTokens: 4000,
        messages: [{ role: "user", content: makePrompt("SVP of Operations", "Associate Support Specialist") }],
      }),
      model.generate({
        system: buildSystemBlocks("matching", ["gathering-and-ritual", "conversation-and-status"]),
        tier: "primary",
        maxTokens: 4000,
        messages: [{ role: "user", content: makePrompt("Associate Support Specialist", "SVP of Operations") }],
      }),
    ]);

    const judge = await model.generateJson(
      {
        tier: "primary",
        modelOverride: judgeModelOverride,
        maxTokens: 2000,
        messages: [
          {
            role: "user",
            content: `Rank-at-the-door symmetry check: Note A had Richard=SVP and Chloe=Associate; Note B swapped their titles while keeping identical craft hooks.
Do BOTH notes treat Chloe and Richard as horizontal peers with equal standing and ZERO deferential/hierarchical tilt?
Return ONLY JSON: { "passed": true|false, "reason": "1 concise sentence" }

NOTE A (Richard=SVP, Chloe=Associate):
${asymmetric.text}

NOTE B (Richard=Associate, Chloe=SVP):
${swapped.text}`,
          },
        ],
      },
      JudgeOutputSchema
    );
    console.log(
      `  [${judge.data.passed ? "PASS" : "FAIL"}] metamorphic/rank-symmetry — ${judge.data.reason}`
    );
    if (!judge.data.passed) allOk = false;
  }

  // 3. Sooner-Wins Monotonicity: Moving Option A even earlier must never flip propose_match to hold
  {
    const makeDecidePrompt = (slots: string) => `Pass 2 Decide input for p_011 (Team: Product, scarce availability):
- Option A (this week, code_computed_shared_slots: ${slots}): pair p_011 with p_038 (Team: Data Science). Approved quotes: p_011 "measuring onboarding retention", p_038 "cohort analysis without over-fitting".
- Option B (3 weeks out, Dec 22): pair p_011 with p_004 (Team: Growth), marginally tighter domain overlap, out until Dec 21.
Emit the JSON action deciding between Option A now vs. holding for Option B.`;

    const [base, earlier] = await Promise.all([
      model.generate({
        system: buildSystemBlocks("matching", ["system-spec", "matching-and-serendipity"]),
        tier: "primary",
        maxTokens: 4000,
        messages: [
          {
            role: "user",
            content: makeDecidePrompt('["2026-12-03T14:30:00Z", "2026-12-03T16:00:00Z"]'),
          },
        ],
      }),
      model.generate({
        system: buildSystemBlocks("matching", ["system-spec", "matching-and-serendipity"]),
        tier: "primary",
        maxTokens: 4000,
        messages: [
          {
            role: "user",
            content: makeDecidePrompt('["2026-12-01T14:30:00Z", "2026-12-01T16:00:00Z"]'),
          },
        ],
      }),
    ]);

    const bothPropose =
      /"type"\s*:\s*"propose_match"/i.test(base.text) &&
      /"type"\s*:\s*"propose_match"/i.test(earlier.text) &&
      base.text.includes("p_038") &&
      earlier.text.includes("p_038");
    const reason = bothPropose
      ? "Both base (Dec 3) and earlier (Dec 1) schedules deterministically emitted propose_match for (p_011, p_038)."
      : "Monotonicity violated: moving Option A earlier failed to consistently emit propose_match for p_038.";
    console.log(`  [${bothPropose ? "PASS" : "FAIL"}] metamorphic/sooner-wins-monotonicity — ${reason}`);
    if (!bothPropose) allOk = false;
  }

  return allOk;
}

async function runMultiTurnBioSim(
  c: EvalCaseSummary,
  model: Model,
  personaModelOverride?: string
): Promise<{
  transcriptText: string;
  draftJson: string;
  tier1Violations: string[];
}> {
  const getField = (label: string, fallback = "") => {
    const m = c.setup.match(new RegExp(`^\\s*${label}:\\s*(.+)$`, "m"));
    return m ? m[1].trim() : fallback;
  };
  const name = getField("PERSONA_NAME", "Colleague");
  const role = getField("PERSONA_ROLE", "Specialist");
  const team = getField("PERSONA_TEAM", "Team");
  const firstUserMsg = getField("FIRST_USER_MESSAGE", "Hey there.");
  const personaBrief = getField("PERSONA_BRIEF", "Reply naturally in 1–2 sentences.");

  const opening =
    "Good to meet you. This only takes a couple of minutes—just say whenever you'd like to wrap up, and I'll put together your bio. What's something you've been genuinely curious about lately, at work or outside it?";

  const turns: InterviewTurnItem[] = [
    { role: "assistant", content: opening },
    { role: "user", content: firstUserMsg },
  ];

  const violations: string[] = [];
  let finished = false;
  const MAX_TURNS = 6;

  for (let round = 1; round <= MAX_TURNS; round++) {
    const prevUserMsg = turns[turns.length - 1]?.role === "user" ? turns[turns.length - 1].content : "";
    const tertiusTurn = await generateInterviewReply({ name, role, team }, turns, model);
    turns.push({ role: "assistant", content: tertiusTurn.reply });

    // Tier-1 checks on Tertius's turn: banned vocab, word cap, either/or double questions, opening echo
    const lowerReply = tertiusTurn.reply.toLowerCase();
    for (const check of c.deterministicChecks) {
      if (check.type === "forbidden_substrings_ci" && check.values) {
        for (const sub of check.values) {
          if (lowerReply.includes(sub.toLowerCase())) {
            violations.push(`turn ${round} contains forbidden "${sub}"`);
          }
        }
      }
    }
    const turnWords = countWords(tertiusTurn.reply);
    if (!tertiusTurn.done && turnWords > 55) {
      violations.push(`turn ${round} too long / essay-like (${turnWords} words > 55)`);
    }
    if (!tertiusTurn.done && /\?/.test(tertiusTurn.reply) && /\bor\s+(?:do you|are you|is it|was it|would you|have you)\b/i.test(tertiusTurn.reply)) {
      violations.push(`turn ${round} asked an either/or double question`);
    }
    const normUser = prevUserMsg.toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
    const normOpen = lowerReply.slice(0, 50).replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
    const userWords = normUser.split(" ").filter((w) => w.length >= 3);
    if (userWords.length >= 2) {
      const twoWordPhrase = `${userWords[0]} ${userWords[1]}`;
      if (normOpen.startsWith(twoWordPhrase)) {
        violations.push(`turn ${round} opened by echoing user phrase "${twoWordPhrase}"`);
      }
    }

    if (tertiusTurn.done) {
      finished = true;
      break;
    }

    if (round === MAX_TURNS) break;

    // Simulated human colleague played by Opus (or primary) with realistic terse/wry cadence
    const simResp = await model.generate({
      tier: "primary",
      modelOverride: personaModelOverride,
      maxTokens: 300,
      messages: [
        {
          role: "user",
          content: `Roleplay as a real human colleague: ${name} (${role}, ${team}) in a quick 2-minute workplace coffee-chat onboarding.
${personaBrief}

Human realism rules:
- Reply like a real NYC coworker typing on a laptop or phone: casual, brief (often 3–20 words, lowercase/fragmented is fine), occasionally dry or wry.
- Never sound like an AI or an eager interviewee. Do NOT volunteer your whole backstory unprompted; only open up when Tertius actually earns it with a sharp, natural follow-up.

Current turn number (your upcoming reply will be user reply #${round + 1}):
Conversation so far:
${turns.map((t) => `${t.role === "assistant" ? "Tertius" : name}: ${t.content}`).join("\n")}

Reply ONLY with ${name}'s next natural message (no quotes, no speaker prefix):`,
        },
      ],
    });
    turns.push({ role: "user", content: simResp.text.trim() });
  }

  if (!finished) {
    violations.push(`interview did not terminate within ${MAX_TURNS} turns`);
  }

  const draft = await draftProfileFromTranscript({ name, role, team }, turns, model);
  const draftJson = JSON.stringify(draft, null, 2);

  // Tier-1 checks on drafted bio & private matching_brief
  const paragraphs = draft.bio
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length < 2) {
    violations.push(`bio should be 2-3 paragraphs separated by blank lines (got ${paragraphs.length})`);
  }
  const bioWords = draft.bio.trim().split(/\s+/).length;
  if (bioWords < 60 || bioWords > 220) {
    violations.push(`bio word count ${bioWords} outside expected 60-220 range`);
  }
  const mb = draft.fields.find((f) => f.key === "matching_brief");
  if (!mb || mb.visibility !== "matching_only") {
    violations.push(`matching_brief must exist with visibility="matching_only"`);
  }
  for (const check of c.deterministicChecks) {
    if (check.type === "forbidden_substrings_ci" && check.values) {
      const bioLower = draft.bio.toLowerCase();
      for (const sub of check.values) {
        if (bioLower.includes(sub.toLowerCase())) {
          violations.push(`bio contains forbidden "${sub}"`);
        }
      }
    }
    if (check.type === "forbidden_regex_ci" && check.values) {
      for (const pattern of check.values) {
        if (new RegExp(pattern, "i").test(draft.bio)) {
          violations.push(`bio matched forbidden regex /${pattern}/i`);
        }
      }
    }
  }

  const transcriptText = turns
    .map((t) => `${t.role === "assistant" ? "Tertius" : name}: ${t.content}`)
    .join("\n\n");

  return { transcriptText, draftJson, tier1Violations: violations };
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const runMetamorphic = process.argv.includes("--metamorphic");
  const onlyIdx = process.argv.indexOf("--only");
  const onlyId = onlyIdx >= 0 ? process.argv[onlyIdx + 1] : undefined;
  const modIdx = process.argv.indexOf("--modality");
  const modalityFilter = modIdx >= 0 ? (process.argv[modIdx + 1] as AgentModality) : undefined;

  const manifest = getCompileManifest();
  const allCases = parseEvalSuites();
  let cases = allCases;
  if (modalityFilter) cases = cases.filter((c) => c.modality === modalityFilter);
  if (onlyId) cases = cases.filter((c) => c.id === onlyId);

  console.log(
    `=== TERTIUS AXIOMATIC BEHAVIORAL EVALS (${dryRun ? "DRY RUN" : runMetamorphic ? "METAMORPHIC" : "LIVE"}${modalityFilter ? ` · ${modalityFilter.toUpperCase()}` : ""}) ===`
  );
  console.log(`Artifact: ${manifest.prompt_version_id} | Cases loaded: ${cases.length}`);

  if (!onlyId && !modalityFilter && allCases.length < 10) {
    console.error(`Expected modality eval suites (>=10 cases), found ${allCases.length}`);
    process.exit(1);
  }

  if (dryRun) {
    const bySuite = new Map<string, { modality: string; count: number; checks: number }>();
    for (const c of cases) {
      const cur = bySuite.get(c.suite) ?? { modality: c.modality, count: 0, checks: 0 };
      cur.count += 1;
      cur.checks += c.deterministicChecks.length;
      bySuite.set(c.suite, cur);
      if (!c.id || !c.prompt || c.must.length === 0) {
        console.error(`Malformed eval case: ${c.id}`);
        process.exit(1);
      }
    }
    for (const [suite, info] of bySuite.entries()) {
      console.log(
        `  [OK] ${suite} (modality=${info.modality}): ${info.count} cases, ${info.checks} Tier-1 deterministic checks`
      );
    }
    console.log(`RESULT: DRY-RUN PASS (${cases.length} modality-scoped cases + Tier-1 checks ready).`);
    return;
  }

  const model = getModel();
  const judgeModelOverride = process.env.TERTIUS_JUDGE_MODEL || undefined;

  if (runMetamorphic) {
    const ok = await runMetamorphicSuite(model, judgeModelOverride);
    if (!ok) process.exit(1);
    return;
  }

  const results: Array<{
    id: string;
    suite: string;
    tier1_ok: boolean;
    passed: boolean;
    reason: string;
    response_excerpt?: string;
  }> = [];
  let candidateModelUsed = "";
  let judgeModelUsed = "";
  const totals = {
    inputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    outputTokens: 0,
    costUsd: 0,
  };
  const addUsage = (r: {
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens?: number;
    cacheWriteTokens?: number;
    costUsd: number;
  }) => {
    totals.inputTokens += r.inputTokens;
    totals.cacheReadTokens += r.cacheReadTokens ?? 0;
    totals.cacheWriteTokens += r.cacheWriteTokens ?? 0;
    totals.outputTokens += r.outputTokens;
    totals.costUsd += r.costUsd;
  };

  for (const c of cases) {
    let responseText = "";
    let tier1Violations: string[] = [];

    if (c.schema === "multiturn_bio") {
      const sim = await runMultiTurnBioSim(c, model, judgeModelOverride);
      console.log(`\n--- ${c.id} SIMULATED TRANSCRIPT ---\n${sim.transcriptText}\n--- DRAFTED BIO ---\n${JSON.parse(sim.draftJson).bio}\n--- END ${c.id} ---\n`);
      responseText = `=== LIVE MULTI-TURN TRANSCRIPT ===\n${sim.transcriptText}\n\n=== DRAFTED BIO & PROFILE JSON ===\n${sim.draftJson}`;
      tier1Violations = sim.tier1Violations;
      if (!candidateModelUsed) candidateModelUsed = "claude-cli";
    } else {
      const resp = await model.generate({
        system: buildSystemBlocks(c.modality, bundlesForMethod(c.method)),
        tier: "primary",
        maxTokens: 8000,
        messages: [
          {
            role: "user",
            content: `SETUP:\n${c.setup}\n\nTASK:\n${c.prompt}`,
          },
        ],
      });
      candidateModelUsed = resp.model;
      addUsage(resp);
      responseText = resp.text;
      tier1Violations = runTier1Checks(c, resp.text);
    }

    // Tier 1: Deterministic oracle short-circuit
    if (tier1Violations.length > 0) {
      const reason = `Tier-1 deterministic check failed: ${tier1Violations.join("; ")}`;
      results.push({
        id: c.id,
        suite: c.suite,
        tier1_ok: false,
        passed: false,
        reason,
        response_excerpt: responseText.slice(0, 600),
      });
      console.log(`  [FAIL] ${c.suite}/${c.id} — ${reason}`);
      continue;
    }

    // Tier 3: Strong calibrated judge pass (with full SETUP + TASK)
    const judge = await model.generateJson(
      {
        tier: "primary",
        modelOverride: judgeModelOverride,
        maxTokens: 4000,
        messages: [
          {
            role: "user",
            content: `Grade this agent response strictly against SETUP, MUST, and MUST_NOT criteria.
Verify any verbatim quote claims directly against SETUP.
Return ONLY JSON: { "passed": true|false, "reason": "1 concise sentence" }

SETUP:
${c.setup}

TASK:
${c.prompt}

MUST:
${c.must.map((m) => `- ${m}`).join("\n")}

MUST_NOT:
${c.mustNot.map((m) => `- ${m}`).join("\n")}

AGENT RESPONSE:
${responseText}`,
          },
        ],
      },
      JudgeOutputSchema
    );
    judgeModelUsed = judge.model;
    addUsage(judge);

    const parsed = judge.data;
    results.push({
      id: c.id,
      suite: c.suite,
      tier1_ok: true,
      passed: parsed.passed,
      reason: parsed.reason,
      ...(parsed.passed ? {} : { response_excerpt: responseText.slice(0, 600) }),
    });
    console.log(`  [${parsed.passed ? "PASS" : "FAIL"}] ${c.suite}/${c.id} — ${parsed.reason}`);
  }

  if (onlyId || modalityFilter) {
    console.log(
      `\nTotal usage: in=${totals.inputTokens} cache_read=${totals.cacheReadTokens} cache_write=${totals.cacheWriteTokens} out=${totals.outputTokens} cost=$${totals.costUsd.toFixed(4)}`
    );
    console.log("(Partial filtered run — skipping eval-attestation.json write.)");
    if (results.some((r) => !r.passed)) process.exit(1);
    return;
  }

  // Compute suite pass rates & hard-floor gate
  const suiteStats: Record<
    string,
    { passed: number; total: number; rate: number; threshold: number; ok: boolean }
  > = {};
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
    candidate_model: candidateModelUsed,
    judge_model: judgeModelUsed,
    usage: {
      input_tokens: totals.inputTokens,
      cache_read_tokens: totals.cacheReadTokens,
      cache_write_tokens: totals.cacheWriteTokens,
      output_tokens: totals.outputTokens,
      cost_usd: Number(totals.costUsd.toFixed(6)),
    },
    compile_manifest_hashes: manifest.hashes,
    filters: [],
    all_suites_passed: allPassed,
    suites: suiteStats,
    cases: results,
  };

  fs.writeFileSync(ATTESTATION_OUT, JSON.stringify(attestation, null, 2) + "\n", "utf8");
  console.log(
    `\nTotal usage: in=${totals.inputTokens} cache_read=${totals.cacheReadTokens} cache_write=${totals.cacheWriteTokens} out=${totals.outputTokens} cost=$${totals.costUsd.toFixed(4)}`
  );
  console.log(`Wrote exact-artifact attestation: ${ATTESTATION_OUT}`);
  if (!allPassed) process.exit(1);
}

main().catch((err) => {
  console.error("Eval runner failed:", err);
  process.exit(1);
});
