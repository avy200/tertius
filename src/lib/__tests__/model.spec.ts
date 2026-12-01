/**
 * model.spec.ts — Model Contract & Injectable Agent Boundary Tests
 *
 * Uses a pure in-memory FakeModel (zero mocks, zero HTTP) to prove:
 *  1. Model tier/effort resolution and gateway-compatible cost estimation.
 *  2. Agent modules (`interview.ts`) depend ONLY on the `Model` contract,
 *     pass cached compiled-mindprint system blocks, pick the right tier,
 *     and degrade gracefully on refusal/error.
 */

import { describe, it, expect, afterEach } from "vitest";
import { getClaudeCliSpawnEnv } from "../env";
import { buildSystemBlocks } from "../agent/mindprint";
import {
  resolveModel,
  resolveEffort,
  estimateCostUsd,
  extractJsonFromText,
  formatMessagesForCli,
  parseClaudeCliJson,
  getModel,
  type Model,
  type ModelRequest,
  type ModelResponse,
} from "@/lib/model";
import { hasLlmCredentials } from "@/lib/env";
import {
  generateInterviewReply,
  streamInterviewReply,
  draftProfileFromTranscript,
  extractHooksFromSelfBio,
} from "@/lib/agent/interview";
import type { z } from "zod";

function makeFakeModel(
  handler: (req: ModelRequest) => string | Error
): { model: Model; calls: ModelRequest[] } {
  const calls: ModelRequest[] = [];
  const model: Model = {
    provider: "fake",
    async generate(req: ModelRequest): Promise<ModelResponse> {
      calls.push(req);
      const out = handler(req);
      if (out instanceof Error) throw out;
      return { text: out, model: "fake-model", inputTokens: 100, outputTokens: 50, costUsd: 0 };
    },
    async generateJson<T>(
      req: ModelRequest,
      schema: z.ZodType<T, z.ZodTypeDef, unknown>
    ): Promise<ModelResponse & { data: T }> {
      const res = await this.generate(req);
      return { ...res, data: schema.parse(extractJsonFromText(res.text)) };
    },
  };
  return { model, calls };
}

describe("Model Contract (src/lib/model.ts)", () => {
  const origEnv = { ...process.env };
  afterEach(() => {
    process.env = { ...origEnv };
  });

  it("resolves primary and fast tiers from env and validates effort", () => {
    process.env.TERTIUS_MODEL = "claude-opus-5-5";
    process.env.TERTIUS_FAST_MODEL = "claude-haiku-5-5";
    process.env.TERTIUS_EFFORT = "high";

    expect(resolveModel("primary")).toBe("claude-opus-5-5");
    expect(resolveModel("fast")).toBe("claude-haiku-5-5");
    expect(resolveEffort("primary")).toBe("high");
    expect(resolveEffort("fast")).toBeUndefined();

    process.env.TERTIUS_EFFORT = "turbo";
    expect(() => resolveEffort("primary")).toThrow(/Invalid effort/);
  });

  it("estimates cost for direct, gateway-prefixed, and prompt-cached calls, returning 0 for unknown models", () => {
    // claude-sonnet-5-5: $2/1M in, $10/1M out; cache write = 1.25x, cache read = 0.10x
    expect(estimateCostUsd("claude-sonnet-5-5", 1_000_000, 1_000_000)).toBeCloseTo(12);
    expect(
      estimateCostUsd("claude-sonnet-5-5", 0, 0, 1_000_000, 1_000_000)
    ).toBeCloseTo(2.7);
    // gateway prefix anthropic/claude-opus-5-5: $4/1M in, $20/1M out
    expect(estimateCostUsd("anthropic/claude-opus-5-5", 500_000, 250_000)).toBeCloseTo(7);
    expect(estimateCostUsd("unknown-future-model", 100_000, 100_000)).toBe(0);
  });

  it("switches to ClaudeCliModel when TERTIUS_MODEL_PROVIDER=claude-cli and parses CLI JSON", () => {
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.AI_GATEWAY_API_KEY;
    process.env.TERTIUS_MODEL_PROVIDER = "claude-cli";

    expect(hasLlmCredentials()).toBe(true);
    expect(getModel().provider).toBe("claude-cli");

    expect(formatMessagesForCli([{ role: "user", content: "Hello" }])).toBe("Hello");
    expect(
      formatMessagesForCli([
        { role: "user", content: "Hi" },
        { role: "assistant", content: "Hello" },
      ])
    ).toBe("User:\nHi\n\nAssistant:\nHello");

    const parsed = parseClaudeCliJson(
      JSON.stringify({
        is_error: false,
        result: "OK",
        stop_reason: "end_turn",
        total_cost_usd: 0.005,
        usage: { input_tokens: 10, cache_creation_input_tokens: 100, output_tokens: 20 },
        modelUsage: { "claude-haiku-4-5": { canonicalModel: "claude-haiku-4-5" } },
      }),
      "haiku"
    );
    expect(parsed).toEqual({
      text: "OK",
      model: "claude-haiku-4-5",
      inputTokens: 10,
      outputTokens: 20,
      cacheReadTokens: 0,
      cacheWriteTokens: 100,
      costUsd: 0.005,
    });

    expect(() =>
      parseClaudeCliJson(JSON.stringify({ is_error: true, result: "auth expired" }), "haiku")
    ).toThrow(/Claude CLI error/);
  });

  it("defaults to claude-cli in dev when CLAUDE_CLI_BIN is set, allows API override, and forces anthropic in prod", () => {
    const env = process.env as Record<string, string | undefined>;
    delete env.TERTIUS_MODEL_PROVIDER;
    env.NODE_ENV = "development";
    env.CLAUDE_CLI_BIN = "/usr/local/bin/claude";
    expect(getModel().provider).toBe("claude-cli");

    // Local API smoke test override
    env.TERTIUS_MODEL_PROVIDER = "anthropic";
    expect(getModel().provider).toBe("anthropic");

    // Production always forces anthropic regardless of CLAUDE_CLI_BIN or TERTIUS_MODEL_PROVIDER
    env.NODE_ENV = "production";
    env.TERTIUS_MODEL_PROVIDER = "claude-cli";
    expect(getModel().provider).toBe("anthropic");
  });

  it("strips ANTHROPIC_API_KEY and gateway keys from ClaudeCliModel child env so CLI never bills the API key", () => {
    const env = process.env as Record<string, string | undefined>;
    env.ANTHROPIC_API_KEY = "sk-ant-should-not-leak";
    env.ANTHROPIC_AUTH_TOKEN = "tok-should-not-leak";
    env.AI_GATEWAY_API_KEY = "gw-should-not-leak";

    const spawnEnv = getClaudeCliSpawnEnv();
    expect(spawnEnv.ANTHROPIC_API_KEY).toBeUndefined();
    expect(spawnEnv.ANTHROPIC_AUTH_TOKEN).toBeUndefined();
    expect(spawnEnv.AI_GATEWAY_API_KEY).toBeUndefined();
    expect(spawnEnv.AI_GATEWAY_BASE_URL).toBeUndefined();
  });
});

describe("Injectable Model Boundary (interview.ts)", () => {
  const person = { name: "Maya Lin", role: "Product Manager", team: "Product" };
  const turns = [{ role: "user" as const, content: "I am obsessed with fair usage-based pricing." }];

  it("routes conversational turns to the primary tier with cached compiled mindprint blocks and structured done signal", async () => {
    const { model, calls } = makeFakeModel(() =>
      JSON.stringify({
        reply: "What made usage-based pricing click for you?",
        done: false,
        hooksCovered: ["obsession"],
      })
    );
    const result = await generateInterviewReply(person, turns, model);

    expect(result).toEqual({
      reply: "What made usage-based pricing click for you?",
      done: false,
      hooksCovered: ["obsession"],
    });
    expect(calls).toHaveLength(1);
    expect(calls[0].tier).toBe("primary");
    expect(calls[0].system?.length).toBe(3); // shared core + interview modality + combined bundles
    expect(calls[0].system?.every((b) => b.cacheable === true)).toBe(true);
    // Modality isolation: Interview prompt shares byte-identical core prefix with Matching
    // and contains zero matching-engine action vocabulary
    const matchingBlocks = buildSystemBlocks("matching");
    expect(calls[0].system?.[0].text).toBe(matchingBlocks[0].text);
    expect(calls[0].system?.[1].text).not.toMatch(/propose_match|ShortlistOutput|DecideOutput|check_slots/);
  });

  it("routes profile drafting to primary tier with Zod JSON validation and degrades cleanly on refusal", async () => {
    const validDraftJson = JSON.stringify({
      bio: "Product Manager obsessed with fair usage-based pricing models.",
      tags: ["pricing", "product"],
      fields: [
        { key: "obsession", value: "Fair usage-based pricing", visibility: "shareable" },
        { key: "teachable", value: "Customer WTP interviews", visibility: "shareable" },
        { key: "ask", value: "Dynamic yield modeling outside SaaS", visibility: "shareable" },
      ],
    });
    const { model, calls } = makeFakeModel(() => `\`\`\`json\n${validDraftJson}\n\`\`\``);
    const draft = await draftProfileFromTranscript(person, turns, model);

    expect(calls[0].tier).toBe("primary");
    expect(draft.fields).toHaveLength(3);
    expect(draft.tags).toContain("pricing");

    // Refusal / error falls back deterministically without crashing onboarding
    const { model: failingModel } = makeFakeModel(() => new Error("stop_reason=refusal"));
    const fallback = await draftProfileFromTranscript(person, turns, failingModel);
    expect(fallback.fields.length).toBeGreaterThanOrEqual(3);
  });

  it("streams plain prose deltas and strips [[DONE]] sentinel without leaking it", async () => {
    const streamedChunks: string[] = [];
    const streamingFake: Model = {
      provider: "fake-stream",
      async generate() {
        throw new Error("should use generateStream");
      },
      async generateStream(_req, onDelta) {
        const parts = ["That gives me ", "plenty to work with—", "drafting your bio now.\n[[DO", "NE]]"];
        for (const p of parts) onDelta(p);
        return {
          text: parts.join(""),
          model: "fake-primary",
          inputTokens: 100,
          outputTokens: 20,
          costUsd: 0,
        };
      },
      async generateJson() {
        throw new Error("unused");
      },
    };

    const res = await streamInterviewReply(person, turns, (d) => streamedChunks.push(d), streamingFake);
    const rendered = streamedChunks.join("");
    expect(rendered).toBe("That gives me plenty to work with—drafting your bio now.");
    expect(rendered).not.toContain("[[DONE]]");
    expect(res.reply).toBe("That gives me plenty to work with—drafting your bio now.");
    expect(res.done).toBe(true);
  });

  it("preserves self-authored bio verbatim and isolates privateNote from the extraction prompt", async () => {
    const rawBio = "  I build pricing tools by day and restore vintage espresso machines on weekends.  ";
    const privateNote = "Confidential: considering switching teams next quarter, do not share.";
    const { model, calls } = makeFakeModel(() =>
      JSON.stringify({
        bio: "Rewritten corporate bio that should be ignored.",
        tags: ["pricing", "espresso"],
        fields: [
          { key: "obsession", value: "Vintage espresso machines", visibility: "shareable" },
          { key: "matching_brief", value: "Pair with hardware or craft-minded peers.", visibility: "shareable" },
        ],
      })
    );

    const result = await extractHooksFromSelfBio(person, rawBio, privateNote, model);

    // (a) User's bio is preserved verbatim even if the model tries to rewrite it
    expect(result.bio).toBe(rawBio.trim());

    // (b) privateNote is NEVER sent in the prompt that extracts public tags / shareable fields
    expect(calls).toHaveLength(1);
    const promptText = calls[0].messages.map((m) => m.content).join("\n");
    expect(promptText).not.toContain(privateNote);
    expect(promptText).not.toContain("considering switching teams");

    // And privateNote is stored strictly with visibility: "matching_only"
    const privateField = result.fields.find((f) => f.key === "private_note");
    expect(privateField).toEqual({
      key: "private_note",
      value: privateNote,
      visibility: "matching_only",
    });
    const briefField = result.fields.find((f) => f.key === "matching_brief");
    expect(briefField?.visibility).toBe("matching_only");
  });
});
