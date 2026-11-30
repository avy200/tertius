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
import {
  resolveModel,
  resolveEffort,
  estimateCostUsd,
  extractJsonFromText,
  type Model,
  type ModelRequest,
  type ModelResponse,
} from "@/lib/model";
import {
  generateInterviewReply,
  draftProfileFromTranscript,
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

  it("estimates cost for direct and gateway-prefixed IDs and returns 0 for unknown models", () => {
    // claude-sonnet-5-5: $2/1M in, $10/1M out
    expect(estimateCostUsd("claude-sonnet-5-5", 1_000_000, 1_000_000)).toBeCloseTo(12);
    // gateway prefix anthropic/claude-opus-5-5: $4/1M in, $20/1M out
    expect(estimateCostUsd("anthropic/claude-opus-5-5", 500_000, 250_000)).toBeCloseTo(7);
    expect(estimateCostUsd("unknown-future-model", 100_000, 100_000)).toBe(0);
  });
});

describe("Injectable Model Boundary (interview.ts)", () => {
  const person = { name: "Maya Lin", role: "Product Manager", team: "Product" };
  const turns = [{ role: "user" as const, content: "I am obsessed with fair usage-based pricing." }];

  it("routes conversational turns to the fast tier with cached compiled mindprint blocks", async () => {
    const { model, calls } = makeFakeModel(() => "What made usage-based pricing click for you?");
    const reply = await generateInterviewReply(person, turns, model);

    expect(reply).toBe("What made usage-based pricing click for you?");
    expect(calls).toHaveLength(1);
    expect(calls[0].tier).toBe("fast");
    expect(calls[0].system?.length).toBe(2); // system-prompt + combined bundles
    expect(calls[0].system?.every((b) => b.cacheable === true)).toBe(true);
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
});
