/**
 * model.ts — First-Class Model Contract & Anthropic Adapter
 *
 * Encapsulates ALL LLM provider details in one deep module:
 * - Provider-agnostic `Model` contract (`generate`, `generateJson`)
 * - Tier resolution (`primary` / `fast`) + optional per-tier `effort`
 * - Per-model pricing & cost estimation for `AgentRun`
 * - Prompt caching (`cacheable` system blocks), refusal/empty guards, fenced JSON parsing
 *
 * Enforced by `src/lib/__tests__/architecture.spec.ts`:
 * - No other file in `src/` may import `@anthropic-ai/sdk`.
 * - No route under `src/app/api/**` may import `src/lib/model` directly.
 */

import Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import { getEnv } from "@/lib/env";

export type ModelTier = "primary" | "fast";
export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export interface SystemBlock {
  text: string;
  cacheable?: boolean;
}

export interface ModelMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ModelRequest {
  system?: SystemBlock[];
  messages: ModelMessage[];
  /** Configured tier (`TERTIUS_MODEL` / `TERTIUS_FAST_MODEL`). Defaults to `"primary"`. */
  tier?: ModelTier;
  /** Explicit model ID override (used by `/api/diag/runs/:id/replay`). */
  modelOverride?: string;
  /** Output token budget (includes thinking tokens on adaptive models). */
  maxTokens?: number;
}

export interface ModelResponse {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}

export interface Model {
  readonly provider: string;
  generate(req: ModelRequest): Promise<ModelResponse>;
  generateJson<T>(
    req: ModelRequest,
    schema: z.ZodType<T, z.ZodTypeDef, unknown>
  ): Promise<ModelResponse & { data: T }>;
}

const EFFORTS: readonly string[] = ["low", "medium", "high", "xhigh", "max"];

/** USD per 1M tokens (Anthropic first-party list prices). */
const PRICING: Record<string, { input: number; output: number }> = {
  "claude-fable-5-2": { input: 8, output: 40 },
  "claude-opus-5-5": { input: 4, output: 20 },
  "claude-opus-5": { input: 5, output: 25 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
  "claude-sonnet-5": { input: 2, output: 10 },
  "claude-sonnet-4-6": { input: 3, output: 15 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-haiku-4-5": { input: 1, output: 5 },
};

const warnedUnpriced = new Set<string>();

export function resolveModel(tier: ModelTier = "primary"): string {
  const env = getEnv();
  return tier === "fast" ? env.tertiusFastModel : env.tertiusModel;
}

export function resolveEffort(tier: ModelTier = "primary"): Effort | undefined {
  const env = getEnv();
  const raw = tier === "fast" ? env.tertiusFastEffort : env.tertiusEffort;
  if (!raw) return undefined;
  if (!EFFORTS.includes(raw)) {
    throw new Error(
      `Invalid effort "${raw}" for ${tier} tier; expected one of ${EFFORTS.join(", ")}.`
    );
  }
  return raw as Effort;
}

export function estimateCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const key = model.replace(/^anthropic\//, "").replace(/\./g, "-");
  const price = PRICING[key];
  if (!price) {
    if (!warnedUnpriced.has(model)) {
      warnedUnpriced.add(model);
      console.warn(`[tertius] no pricing for model "${model}"; recording costUsd=0`);
    }
    return 0;
  }
  return (inputTokens * price.input + outputTokens * price.output) / 1_000_000;
}

export function extractJsonFromText(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

export class AnthropicModel implements Model {
  readonly provider = "anthropic";

  private getClient(): Anthropic {
    const env = getEnv();
    const apiKey = env.aiGatewayApiKey || env.anthropicApiKey;
    if (!apiKey) {
      throw new Error(
        "ANTHROPIC_API_KEY (or AI_GATEWAY_API_KEY) is not configured — cannot invoke model."
      );
    }
    return new Anthropic({
      apiKey,
      ...(env.aiGatewayBaseUrl ? { baseURL: env.aiGatewayBaseUrl } : {}),
    });
  }

  async generate(req: ModelRequest): Promise<ModelResponse> {
    const client = this.getClient();
    const model = req.modelOverride ?? resolveModel(req.tier);
    const effort = resolveEffort(req.tier);

    const systemBlocks: Anthropic.TextBlockParam[] | undefined = req.system?.map((b) => ({
      type: "text",
      text: b.text,
      ...(b.cacheable ? { cache_control: { type: "ephemeral" as const } } : {}),
    }));

    const response = await client.messages.create({
      model,
      max_tokens: req.maxTokens ?? 16000,
      ...(effort ? { output_config: { effort } } : {}),
      ...(systemBlocks && systemBlocks.length > 0 ? { system: systemBlocks } : {}),
      messages: req.messages,
    });

    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");

    const stopReason = response.stop_reason;
    if (stopReason === "refusal") {
      throw new Error(`Model ${model} declined the request (stop_reason=refusal).`);
    }
    if (!text.trim()) {
      throw new Error(`Model ${model} returned no text (stop_reason=${stopReason}).`);
    }

    const inputTokens = response.usage?.input_tokens ?? 0;
    const outputTokens = response.usage?.output_tokens ?? 0;
    const costUsd = estimateCostUsd(model, inputTokens, outputTokens);

    return { text, model, inputTokens, outputTokens, costUsd };
  }

  async generateJson<T>(
    req: ModelRequest,
    schema: z.ZodType<T, z.ZodTypeDef, unknown>
  ): Promise<ModelResponse & { data: T }> {
    const res = await this.generate(req);
    const data = schema.parse(extractJsonFromText(res.text));
    return { ...res, data };
  }
}

let defaultModel: Model | null = null;

export function getModel(): Model {
  if (!defaultModel) {
    defaultModel = new AnthropicModel();
  }
  return defaultModel;
}
