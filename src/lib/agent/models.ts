/**
 * models.ts — Model selection & cost estimation
 *
 * Which model runs is configuration, not code: set TERTIUS_MODEL /
 * TERTIUS_FAST_MODEL (read in env.ts). Call sites pick a *tier*, never an ID.
 */

import { getEnv } from "@/lib/env";

export type ModelTier = "primary" | "fast";

export function resolveModel(tier: ModelTier = "primary"): string {
  const env = getEnv();
  return tier === "fast" ? env.tertiusFastModel : env.tertiusModel;
}

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";
const EFFORTS: readonly string[] = ["low", "medium", "high", "xhigh", "max"];

/** Configured effort for a tier, or undefined to use the model's default. */
export function resolveEffort(tier: ModelTier = "primary"): Effort | undefined {
  const env = getEnv();
  const raw = tier === "fast" ? env.tertiusFastEffort : env.tertiusEffort;
  if (!raw) return undefined;
  if (!EFFORTS.includes(raw)) {
    throw new Error(`Invalid effort "${raw}" for ${tier} tier; expected one of ${EFFORTS.join(", ")}.`);
  }
  return raw as Effort;
}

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

/**
 * Estimated cost for AgentRun tracking. Tolerates gateway-style IDs
 * (`anthropic/claude-opus-5-5`). Unknown models cost 0 and warn once.
 */
export function estimateCostUsd(model: string, inputTokens: number, outputTokens: number): number {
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
