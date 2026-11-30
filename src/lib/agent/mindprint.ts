/**
 * mindprint.ts — Pure Compiled Mindprint Loader
 *
 * Loads and caches the Gate-G5-compiled mindprint (`agent/compiled/`):
 * - `system-prompt.md` (5 concatenated prompt sections)
 * - `bundles/<track>.md` (4 compressed Stage-6 runtime bundles)
 * - `compile-manifest.json` (exact `prompt_version_id` & SHA-256 hashes for AgentRun replay)
 *
 * Zero provider SDK or HTTP code lives here — model execution belongs in `src/lib/model.ts`.
 */

import fs from "fs";
import path from "path";
import type { SystemBlock } from "@/lib/model";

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

export function buildSystemBlocks(bundles: BundleName[] = []): SystemBlock[] {
  const blocks: SystemBlock[] = [
    { text: getSystemPrompt(), cacheable: true },
  ];

  if (bundles.length > 0) {
    const combined = bundles
      .map((b) => `\n\n---\n# RUNTIME BUNDLE: ${b}\n\n${getRuntimeBundle(b)}`)
      .join("");
    blocks.push({ text: combined, cacheable: true });
  }

  return blocks;
}
