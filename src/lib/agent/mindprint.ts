/**
 * mindprint.ts — Compiled Mindprint Loader & Claude AI Gateway Client
 *
 * Loads the exact Gate-G5-compiled mindprint (`agent/compiled/`):
 * - `system-prompt.md` (5 concatenated prompt sections)
 * - `bundles/<track>.md` (4 compressed Stage-6 runtime bundles)
 * - `compile-manifest.json` (exact `prompt_version_id` & SHA-256 hashes for AgentRun replay)
 */

import fs from "fs";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";
import { getEnv } from "@/lib/env";
import { estimateCostUsd, resolveEffort, resolveModel, type ModelTier } from "./models";

export type BundleName =
  | "system-spec"
  | "matching-and-serendipity"
  | "gathering-and-ritual"
  | "conversation-and-status";

export interface CompileManifest {
  mindprint_id: string;
  call_sign: string;
  prompt_version_id: string;
  compiled_at: string;
  byte_size: number;
  lint_passed: boolean;
  hashes: Record<string, string>;
}

const COMPILED_DIR = path.join(process.cwd(), "agent", "compiled");

let cachedSystemPrompt: string | null = null;
let cachedManifest: CompileManifest | null = null;
const cachedBundles = new Map<BundleName, string>();

export function getCompileManifest(): CompileManifest {
  if (!cachedManifest) {
    const raw = fs.readFileSync(path.join(COMPILED_DIR, "compile-manifest.json"), "utf8");
    cachedManifest = JSON.parse(raw) as CompileManifest;
  }
  return cachedManifest;
}

export function getSystemPrompt(): string {
  if (!cachedSystemPrompt) {
    cachedSystemPrompt = fs.readFileSync(path.join(COMPILED_DIR, "system-prompt.md"), "utf8");
  }
  return cachedSystemPrompt;
}

export function getRuntimeBundle(name: BundleName): string {
  const existing = cachedBundles.get(name);
  if (existing) return existing;
  const content = fs.readFileSync(path.join(COMPILED_DIR, "bundles", `${name}.md`), "utf8");
  cachedBundles.set(name, content);
  return content;
}

export function assembleCachedSystemBlocks(bundles: BundleName[]): Anthropic.TextBlockParam[] {
  const blocks: Anthropic.TextBlockParam[] = [
    {
      type: "text",
      text: getSystemPrompt(),
      cache_control: { type: "ephemeral" },
    },
  ];

  if (bundles.length > 0) {
    const combinedBundles = bundles
      .map((b) => `\n\n---\n# RUNTIME BUNDLE: ${b}\n\n${getRuntimeBundle(b)}`)
      .join("");
    blocks.push({
      type: "text",
      text: combinedBundles,
      cache_control: { type: "ephemeral" },
    });
  }

  return blocks;
}

export function getAnthropicClient(): Anthropic | null {
  const env = getEnv();
  const apiKey = env.aiGatewayApiKey || env.anthropicApiKey;
  if (!apiKey) return null;
  return new Anthropic({ apiKey, ...(env.aiGatewayBaseUrl ? { baseURL: env.aiGatewayBaseUrl } : {}) });
}

export interface ClaudeCallResult {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}

export async function callTertiusClaude(opts: {
  bundles: BundleName[];
  messages: Anthropic.MessageParam[];
  /** Which configured model to use (TERTIUS_MODEL / TERTIUS_FAST_MODEL). */
  tier?: ModelTier;
  /** Explicit model ID; overrides `tier` (used by diag replay). */
  model?: string;
  /** Includes thinking tokens on current models — leave headroom. */
  maxTokens?: number;
}): Promise<ClaudeCallResult> {
  const client = getAnthropicClient();
  const model = opts.model ?? resolveModel(opts.tier);
  const effort = resolveEffort(opts.tier);

  if (!client) {
    throw new Error(
      "ANTHROPIC_API_KEY (or AI_GATEWAY_API_KEY) is not configured — cannot invoke Claude."
    );
  }

  const response = await client.messages.create({
    model,
    max_tokens: opts.maxTokens ?? 16000,
    ...(effort ? { output_config: { effort } } : {}),
    system: assembleCachedSystemBlocks(opts.bundles),
    messages: opts.messages,
  });

  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");

  // Callers fall back to deterministic output on throw; never hand them an empty reply.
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
