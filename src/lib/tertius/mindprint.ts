/**
 * mindprint.ts — Compiled Mindprint Loader & Claude AI Gateway Client
 *
 * Loads the exact Gate-G5-compiled mindprint (`mindprints/tertius/compiled/`):
 * - `system-prompt.md` (5 concatenated prompt sections)
 * - `bundles/<track>.md` (4 compressed Stage-6 runtime bundles)
 * - `compile-manifest.json` (exact `prompt_version_id` & SHA-256 hashes for AgentRun replay)
 */

import fs from "fs";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";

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

const COMPILED_DIR = path.join(process.cwd(), "mindprints", "tertius", "compiled");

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
  const apiKey = process.env.AI_GATEWAY_API_KEY || process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  const baseURL = process.env.AI_GATEWAY_BASE_URL || undefined;
  return new Anthropic({ apiKey, ...(baseURL ? { baseURL } : {}) });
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
  model?: string;
  maxTokens?: number;
}): Promise<ClaudeCallResult> {
  const client = getAnthropicClient();
  const model = opts.model ?? "claude-sonnet-4-5-20250929";

  if (!client) {
    throw new Error(
      "ANTHROPIC_API_KEY (or AI_GATEWAY_API_KEY) is not configured — cannot invoke Claude."
    );
  }

  const response = await client.messages.create({
    model,
    max_tokens: opts.maxTokens ?? 4096,
    system: assembleCachedSystemBlocks(opts.bundles),
    messages: opts.messages,
  });

  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");

  const inputTokens = response.usage?.input_tokens ?? 0;
  const outputTokens = response.usage?.output_tokens ?? 0;
  // Approximate Sonnet 4.5 pricing ($3 / 1M in, $15 / 1M out) for AgentRun cost tracking
  const costUsd = (inputTokens * 3 + outputTokens * 15) / 1_000_000;

  return { text, model, inputTokens, outputTokens, costUsd };
}
