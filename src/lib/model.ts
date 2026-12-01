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

import { spawn } from "node:child_process";
import Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import { getClaudeCliSpawnEnv, getEnv } from "@/lib/env";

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
  /** Allow bounded web search (max 1 lookup) for public cultural nouns (books, films, exhibits). */
  enableWebSearch?: boolean;
}

export interface ModelResponse {
  text: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens?: number;
  cacheWriteTokens?: number;
  costUsd: number;
}

export interface Model {
  readonly provider: string;
  generate(req: ModelRequest): Promise<ModelResponse>;
  generateStream?(
    req: ModelRequest,
    onDelta: (delta: string) => void
  ): Promise<ModelResponse>;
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
  outputTokens: number,
  cacheWriteTokens = 0,
  cacheReadTokens = 0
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
  const effectiveInput =
    inputTokens + cacheWriteTokens * 1.25 + cacheReadTokens * 0.1;
  return (effectiveInput * price.input + outputTokens * price.output) / 1_000_000;
}

function logModelUsage(provider: string, res: ModelResponse): void {
  const cr = res.cacheReadTokens ?? 0;
  const cw = res.cacheWriteTokens ?? 0;
  console.info(
    `[tertius:llm] provider=${provider} model=${res.model} in=${res.inputTokens} cache_read=${cr} cache_write=${cw} out=${res.outputTokens} cost=$${res.costUsd.toFixed(6)}`
  );
}

export function extractJsonFromText(raw: string): unknown {
  const trimmed = raw.trim();
  const fencedMatches = Array.from(trimmed.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi));
  for (let i = fencedMatches.length - 1; i >= 0; i--) {
    try {
      return JSON.parse(fencedMatches[i][1].trim());
    } catch {
      // Try earlier fenced block or fallback
    }
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    const lastClose = Math.max(trimmed.lastIndexOf("}"), trimmed.lastIndexOf("]"));
    if (lastClose !== -1) {
      const openChar = trimmed[lastClose] === "}" ? "{" : "[";
      let idx = trimmed.indexOf(openChar);
      while (idx !== -1 && idx < lastClose) {
        try {
          return JSON.parse(trimmed.slice(idx, lastClose + 1));
        } catch {
          idx = trimmed.indexOf(openChar, idx + 1);
        }
      }
    }
    throw new SyntaxError("Could not extract valid JSON from model output.");
  }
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

    const tools = req.enableWebSearch
      ? ([{ type: "web_search_20250305", name: "web_search", max_uses: 1 }] as const)
      : undefined;

    let messages: Anthropic.MessageParam[] = req.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    let response = await client.messages.create({
      model,
      max_tokens: req.maxTokens ?? 16000,
      ...(effort ? { output_config: { effort } } : {}),
      ...(systemBlocks && systemBlocks.length > 0 ? { system: systemBlocks } : {}),
      ...(tools ? { tools: [...tools] } : {}),
      messages,
    });

    const sumUsage = (
      acc: { input: number; output: number; cacheRead: number; cacheWrite: number },
      u:
        | {
            input_tokens?: number;
            output_tokens?: number;
            cache_read_input_tokens?: number;
            cache_creation_input_tokens?: number;
          }
        | undefined
    ) => ({
      input: acc.input + (u?.input_tokens ?? 0),
      output: acc.output + (u?.output_tokens ?? 0),
      cacheRead: acc.cacheRead + (u?.cache_read_input_tokens ?? 0),
      cacheWrite: acc.cacheWrite + (u?.cache_creation_input_tokens ?? 0),
    });

    let totalUsage = sumUsage(
      { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      response.usage as
        | {
            input_tokens?: number;
            output_tokens?: number;
            cache_read_input_tokens?: number;
            cache_creation_input_tokens?: number;
          }
        | undefined
    );

    // Handle server-side tool `pause_turn` gracefully with a single continuation turn
    if ((response.stop_reason as string | null) === "pause_turn") {
      messages = [
        ...messages,
        {
          role: "assistant",
          content: response.content as unknown as Anthropic.ContentBlockParam[],
        },
      ];
      response = await client.messages.create({
        model,
        max_tokens: req.maxTokens ?? 16000,
        ...(effort ? { output_config: { effort } } : {}),
        ...(systemBlocks && systemBlocks.length > 0 ? { system: systemBlocks } : {}),
        ...(tools ? { tools: [...tools] } : {}),
        messages,
      });
      totalUsage = sumUsage(
        totalUsage,
        response.usage as
          | {
              input_tokens?: number;
              output_tokens?: number;
              cache_read_input_tokens?: number;
              cache_creation_input_tokens?: number;
            }
          | undefined
      );
    }

    const textBlocks = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .filter((t) => t.trim().length > 0);
    const text = textBlocks.join("\n");

    const stopReason = response.stop_reason;
    if (stopReason === "refusal") {
      throw new Error(`Model ${model} declined the request (stop_reason=refusal).`);
    }
    if (!text.trim()) {
      throw new Error(`Model ${model} returned no text (stop_reason=${stopReason}).`);
    }

    const inputTokens = totalUsage.input;
    const outputTokens = totalUsage.output;
    const cacheReadTokens = totalUsage.cacheRead;
    const cacheWriteTokens = totalUsage.cacheWrite;
    const costUsd = estimateCostUsd(
      model,
      inputTokens,
      outputTokens,
      cacheWriteTokens,
      cacheReadTokens
    );

    const result: ModelResponse = {
      text,
      model,
      inputTokens,
      outputTokens,
      cacheReadTokens,
      cacheWriteTokens,
      costUsd,
    };
    logModelUsage(this.provider, result);
    return result;
  }

  async generateStream(
    req: ModelRequest,
    onDelta: (delta: string) => void
  ): Promise<ModelResponse> {
    const client = this.getClient();
    const model = req.modelOverride ?? resolveModel(req.tier);
    const effort = resolveEffort(req.tier);

    const systemBlocks: Anthropic.TextBlockParam[] | undefined = req.system?.map((b) => ({
      type: "text",
      text: b.text,
      ...(b.cacheable ? { cache_control: { type: "ephemeral" as const } } : {}),
    }));

    const tools = req.enableWebSearch
      ? ([{ type: "web_search_20250305", name: "web_search", max_uses: 1 }] as const)
      : undefined;

    const stream = client.messages.stream({
      model,
      max_tokens: req.maxTokens ?? 16000,
      ...(effort ? { output_config: { effort } } : {}),
      ...(systemBlocks && systemBlocks.length > 0 ? { system: systemBlocks } : {}),
      ...(tools ? { tools: [...tools] } : {}),
      messages: req.messages,
    });

    stream.on("text", (delta) => {
      if (delta) onDelta(delta);
    });

    const response = await stream.finalMessage();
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

    const usage = response.usage as
      | {
          input_tokens?: number;
          output_tokens?: number;
          cache_read_input_tokens?: number;
          cache_creation_input_tokens?: number;
        }
      | undefined;
    const inputTokens = usage?.input_tokens ?? 0;
    const outputTokens = usage?.output_tokens ?? 0;
    const cacheReadTokens = usage?.cache_read_input_tokens ?? 0;
    const cacheWriteTokens = usage?.cache_creation_input_tokens ?? 0;
    const costUsd = estimateCostUsd(
      model,
      inputTokens,
      outputTokens,
      cacheWriteTokens,
      cacheReadTokens
    );

    const result: ModelResponse = {
      text,
      model,
      inputTokens,
      outputTokens,
      cacheReadTokens,
      cacheWriteTokens,
      costUsd,
    };
    logModelUsage(this.provider, result);
    return result;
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

export function formatMessagesForCli(messages: ModelMessage[]): string {
  if (messages.length === 1 && messages[0].role === "user") {
    return messages[0].content;
  }
  return messages
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}:\n${m.content}`)
    .join("\n\n");
}

interface ClaudeCliJsonOutput {
  is_error?: boolean;
  result?: string;
  stop_reason?: string | null;
  total_cost_usd?: number;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
    cache_read_input_tokens?: number;
    cache_creation_input_tokens?: number;
  };
  modelUsage?: Record<string, { canonicalModel?: string }>;
}

export function parseClaudeCliJson(raw: string, requestedModel: string): ModelResponse {
  let parsed: ClaudeCliJsonOutput;
  try {
    parsed = JSON.parse(raw.trim()) as ClaudeCliJsonOutput;
  } catch (err) {
    throw new Error(
      `Claude CLI returned non-JSON output: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  if (parsed.is_error) {
    throw new Error(`Claude CLI error: ${parsed.result || "unknown error"}`);
  }
  if (parsed.stop_reason === "refusal") {
    throw new Error(`Model ${requestedModel} declined the request (stop_reason=refusal).`);
  }

  const text = (parsed.result ?? "").trim();
  if (!text) {
    throw new Error(
      `Claude CLI returned no text (stop_reason=${parsed.stop_reason ?? "unknown"}).`
    );
  }

  const inputTokens = parsed.usage?.input_tokens ?? 0;
  const cacheReadTokens = parsed.usage?.cache_read_input_tokens ?? 0;
  const cacheWriteTokens = parsed.usage?.cache_creation_input_tokens ?? 0;
  const outputTokens = parsed.usage?.output_tokens ?? 0;
  const resolvedModel =
    (parsed.modelUsage && Object.values(parsed.modelUsage)[0]?.canonicalModel) ||
    requestedModel;
  const costUsd =
    typeof parsed.total_cost_usd === "number"
      ? parsed.total_cost_usd
      : estimateCostUsd(
          resolvedModel,
          inputTokens,
          outputTokens,
          cacheWriteTokens,
          cacheReadTokens
        );

  return {
    text,
    model: resolvedModel,
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    costUsd,
  };
}

/**
 * Local-dev Model adapter backed by the official Claude Code CLI (`claude -p`).
 * Enabled when `TERTIUS_MODEL_PROVIDER="claude-cli"`.
 */
export class ClaudeCliModel implements Model {
  readonly provider = "claude-cli";

  async generate(req: ModelRequest): Promise<ModelResponse> {
    const env = getEnv();
    const rawModel = req.modelOverride ?? resolveModel(req.tier);
    const model = rawModel.replace(/^anthropic\//, "");
    const effort = resolveEffort(req.tier);

    const args = [
      "-p",
      "--output-format",
      "json",
      "--tools",
      req.enableWebSearch ? "WebSearch" : "",
      ...(req.enableWebSearch ? ["--allowedTools", "WebSearch"] : []),
      "--no-session-persistence",
      "--safe-mode",
      "--model",
      model,
    ];
    if (effort) {
      args.push("--effort", effort);
    }
    const systemText = req.system?.map((b) => b.text).join("\n\n").trim();
    if (systemText) {
      args.push("--system-prompt", systemText);
    }

    const prompt = formatMessagesForCli(req.messages);
    const stdout = await new Promise<string>((resolve, reject) => {
      const child = spawn(env.claudeCliBin, args, {
        stdio: ["pipe", "pipe", "pipe"],
        env: getClaudeCliSpawnEnv(),
      });

      let out = "";
      let err = "";
      const timer = setTimeout(() => {
        child.kill("SIGKILL");
        reject(new Error("Claude CLI timed out after 120s."));
      }, 120_000);

      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      child.stdout.on("data", (chunk: string) => {
        out += chunk;
      });
      child.stderr.on("data", (chunk: string) => {
        err += chunk;
      });
      child.on("error", (spawnErr) => {
        clearTimeout(timer);
        reject(
          new Error(
            `Failed to spawn Claude CLI (${env.claudeCliBin}): ${spawnErr.message}`
          )
        );
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        if (code !== 0) {
          reject(
            new Error(
              `Claude CLI exited with code ${code}: ${(err || out).trim().slice(0, 500)}`
            )
          );
          return;
        }
        resolve(out);
      });

      child.stdin.write(prompt);
      child.stdin.end();
    });

    const result = parseClaudeCliJson(stdout, model);
    logModelUsage(this.provider, result);
    return result;
  }

  async generateStream(
    req: ModelRequest,
    onDelta: (delta: string) => void
  ): Promise<ModelResponse> {
    const env = getEnv();
    const rawModel = req.modelOverride ?? resolveModel(req.tier);
    const model = rawModel.replace(/^anthropic\//, "");
    const effort = resolveEffort(req.tier);

    const args = [
      "-p",
      "--output-format",
      "stream-json",
      "--verbose",
      "--include-partial-messages",
      "--tools",
      req.enableWebSearch ? "WebSearch" : "",
      ...(req.enableWebSearch ? ["--allowedTools", "WebSearch"] : []),
      "--no-session-persistence",
      "--safe-mode",
      "--model",
      model,
    ];
    if (effort) {
      args.push("--effort", effort);
    }
    const systemText = req.system?.map((b) => b.text).join("\n\n").trim();
    if (systemText) {
      args.push("--system-prompt", systemText);
    }

    const prompt = formatMessagesForCli(req.messages);
    let emittedAny = false;

    const resultLine = await new Promise<string>((resolve, reject) => {
      const child = spawn(env.claudeCliBin, args, {
        stdio: ["pipe", "pipe", "pipe"],
        env: getClaudeCliSpawnEnv(),
      });

      let lineBuf = "";
      let lastResultLine = "";
      let rawOut = "";
      let err = "";
      const timer = setTimeout(() => {
        child.kill("SIGKILL");
        reject(new Error("Claude CLI stream timed out after 120s."));
      }, 120_000);

      const handleLine = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        try {
          const obj = JSON.parse(trimmed) as {
            type?: string;
            event?: {
              type?: string;
              delta?: { type?: string; text?: string };
            };
          };
          if (
            obj.type === "stream_event" &&
            obj.event?.type === "content_block_delta" &&
            obj.event.delta?.type === "text_delta" &&
            typeof obj.event.delta.text === "string" &&
            obj.event.delta.text.length > 0
          ) {
            emittedAny = true;
            onDelta(obj.event.delta.text);
          } else if (obj.type === "result") {
            lastResultLine = trimmed;
          }
        } catch {
          // Ignore non-JSON diagnostic lines in stream-json mode
        }
      };

      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      child.stdout.on("data", (chunk: string) => {
        rawOut += chunk;
        lineBuf += chunk;
        let nl = lineBuf.indexOf("\n");
        while (nl !== -1) {
          handleLine(lineBuf.slice(0, nl));
          lineBuf = lineBuf.slice(nl + 1);
          nl = lineBuf.indexOf("\n");
        }
      });
      child.stderr.on("data", (chunk: string) => {
        err += chunk;
      });
      child.on("error", (spawnErr) => {
        clearTimeout(timer);
        reject(
          new Error(
            `Failed to spawn Claude CLI (${env.claudeCliBin}): ${spawnErr.message}`
          )
        );
      });
      child.on("close", (code) => {
        clearTimeout(timer);
        if (lineBuf.trim()) handleLine(lineBuf);
        if (code !== 0) {
          reject(
            new Error(
              `Claude CLI exited with code ${code}: ${(err || rawOut).trim().slice(0, 500)}`
            )
          );
          return;
        }
        if (!lastResultLine) {
          reject(new Error("Claude CLI stream ended without a result event."));
          return;
        }
        resolve(lastResultLine);
      });

      child.stdin.write(prompt);
      child.stdin.end();
    });

    const result = parseClaudeCliJson(resultLine, model);
    if (!emittedAny && result.text) {
      onDelta(result.text);
    }
    logModelUsage(this.provider, result);
    return result;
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
  const wanted = getEnv().modelProvider;
  if (!defaultModel || defaultModel.provider !== wanted) {
    defaultModel = wanted === "claude-cli" ? new ClaudeCliModel() : new AnthropicModel();
  }
  return defaultModel;
}
