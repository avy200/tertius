/**
 * mindprint.ts — Pure Compiled Mindprint Loader (Shared Core + Split Modalities)
 *
 * Loads and caches the Gate-G5-compiled mindprint (`agent/compiled/`):
 * - `core-prompt.md`      — Shared persona, voice, rules & trust floor (cached across BOTH modalities)
 * - `interview-prompt.md` — Interview Modality (M1): isolated onboarding sandbox & dual-bio drafting
 * - `matching-prompt.md`  — Matching Modality (M2–M6): whole-room matching, 4-week timing, intros, feedback
 * - `bundles/<track>.md`  — 4 compressed Stage-6 runtime bundles
 * - `compile-manifest.json` — exact `prompt_version_id` & SHA-256 hashes for AgentRun replay
 *
 * Zero provider SDK or HTTP code lives here — model execution belongs in `src/lib/model.ts`.
 */

import fs from "fs";
import path from "path";
import type { SystemBlock } from "@/lib/model";

export type AgentModality = "interview" | "matching";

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
  byte_size_core?: number;
  byte_size_interview?: number;
  byte_size_matching?: number;
  lint_passed: boolean;
  hashes: Record<string, string>;
}

const COMPILED_DIR = path.join(process.cwd(), "agent", "compiled");

let cachedCorePrompt: string | null = null;
const cachedModalityPrompts = new Map<AgentModality, string>();
let cachedManifest: CompileManifest | null = null;
const cachedBundles = new Map<BundleName, string>();

export function getCompileManifest(): CompileManifest {
  if (!cachedManifest) {
    const raw = fs.readFileSync(path.join(COMPILED_DIR, "compile-manifest.json"), "utf8");
    cachedManifest = JSON.parse(raw) as CompileManifest;
  }
  return cachedManifest;
}

export function getCorePrompt(): string {
  if (!cachedCorePrompt) {
    cachedCorePrompt = fs.readFileSync(path.join(COMPILED_DIR, "core-prompt.md"), "utf8");
  }
  return cachedCorePrompt;
}

export function getModalityPrompt(modality: AgentModality): string {
  const existing = cachedModalityPrompts.get(modality);
  if (existing) return existing;
  const filename = modality === "interview" ? "interview-prompt.md" : "matching-prompt.md";
  const content = fs.readFileSync(path.join(COMPILED_DIR, filename), "utf8");
  cachedModalityPrompts.set(modality, content);
  return content;
}

export function getRuntimeBundle(name: BundleName): string {
  const existing = cachedBundles.get(name);
  if (existing) return existing;
  const content = fs.readFileSync(path.join(COMPILED_DIR, "bundles", `${name}.md`), "utf8");
  cachedBundles.set(name, content);
  return content;
}

/**
 * Assemble cacheable system blocks for a specific modality:
 *   Block 1: Shared Core (byte-identical across Interview & Matching -> shared prompt cache prefix)
 *   Block 2: Modality Prompt (strictly Interview OR Matching)
 *   Block 3: Optional runtime bundles
 */
export function buildSystemBlocks(
  modality: AgentModality,
  bundles: BundleName[] = []
): SystemBlock[] {
  const blocks: SystemBlock[] = [
    { text: getCorePrompt(), cacheable: true },
    { text: getModalityPrompt(modality), cacheable: true },
  ];

  if (bundles.length > 0) {
    const combined = bundles
      .map((b) => `\n\n---\n# RUNTIME BUNDLE: ${b}\n\n${getRuntimeBundle(b)}`)
      .join("");
    blocks.push({ text: combined, cacheable: true });
  }

  return blocks;
}
