/**
 * interview.ts — Onboarding Interview & Profile Drafting (Method M1)
 *
 * Keeps all interview prompting, model calls, and deterministic local-dev
 * fallbacks inside `src/lib/agent/` so `src/app/api/interview/route.ts`
 * stays a thin I/O layer.
 */

import { getModel, type Model } from "@/lib/model";
import { buildSystemBlocks } from "./mindprint";
import {
  InterviewTurnOutputSchema,
  ProfileDraftOutputSchema,
  type InterviewTurnOutput,
} from "./schemas";
import type { z } from "zod";

export interface InterviewParticipant {
  name: string;
  role: string;
  team: string;
}

export interface InterviewTurnItem {
  role: "user" | "assistant";
  content: string;
}

export type ProfileDraft = z.infer<typeof ProfileDraftOutputSchema>;

const INTERVIEW_BUNDLES = ["conversation-and-status", "gathering-and-ritual"] as const;

export async function draftProfileFromTranscript(
  person: InterviewParticipant,
  turns: InterviewTurnItem[],
  model: Model = getModel()
): Promise<ProfileDraft> {
  const transcriptText = turns.map((t) => `${t.role.toUpperCase()}: ${t.content}`).join("\n\n");

  try {
    const res = await model.generateJson(
      {
        system: buildSystemBlocks("interview", [...INTERVIEW_BUNDLES]),
        tier: "primary",
        maxTokens: 8000,
        messages: [
          {
            role: "user",
            content: `Execute method M1-interview-and-draft (Dual-Bio Draft Step) in the Interviewer register.
Draft TWO optimum-length bios from ONLY what ${person.name || "the participant"} actually said below (zero fabricated facts, zero assumed pronouns!):
1. "bio": 40-70 words (2-3 crisp sentences) in their own voice — user-facing, editable, safe for peer intros.
2. "matching_brief" field (ALWAYS visibility: "matching_only"): 60-100 words written for Tertius's Matching Modality — distills what energizes them, what kind of counterpart gap/discipline would create spark, and any private context that must NEVER appear in intros.
3. Structured hook fields ("obsession", "teachable", "ask", "past_lives", "wish_asked"): mark conversational hooks "shareable" and any sensitive/career-transition notes "matching_only".

Participant: ${person.name} (${person.role}, ${person.team})
Transcript:
${transcriptText}

Return ONLY valid JSON:
{
  "bio": "40-70 words (2-3 sentences) in their own voice",
  "tags": ["3-6 lowercase tags"],
  "fields": [
    { "key": "obsession", "value": "...", "visibility": "shareable" },
    { "key": "teachable", "value": "...", "visibility": "shareable" },
    { "key": "ask", "value": "...", "visibility": "shareable" },
    { "key": "past_lives", "value": "...", "visibility": "shareable" },
    { "key": "wish_asked", "value": "...", "visibility": "shareable" },
    { "key": "matching_brief", "value": "60-100 words of matching signal for Tertius...", "visibility": "matching_only" }
  ]
}`,
          },
        ],
      },
      ProfileDraftOutputSchema
    );
    // Hard safety net: matching_brief is ALWAYS matching_only
    return {
      ...res.data,
      fields: res.data.fields.map((f) =>
        f.key === "matching_brief" ? { ...f, visibility: "matching_only" as const } : f
      ),
    };
  } catch {
    // Safe fallback: never auto-expose raw interview turns as shareable before user edits
    return {
      bio: `${person.role} on ${person.team} curious about cross-disciplinary conversations.`,
      tags: [person.team.toLowerCase(), "coffee-chats"],
      fields: [
        {
          key: "obsession",
          value: "Edit with the problem you're chewing on right now",
          visibility: "matching_only",
        },
        {
          key: "teachable",
          value: `20-minute crash course on ${person.role}`,
          visibility: "matching_only",
        },
        {
          key: "ask",
          value: "Fresh perspective from outside my team",
          visibility: "matching_only",
        },
      ],
    };
  }
}

export async function generateInterviewReply(
  person: InterviewParticipant,
  turns: InterviewTurnItem[],
  model: Model = getModel()
): Promise<InterviewTurnOutput> {
  const userTurnCount = turns.filter((t) => t.role === "user").length;
  try {
    const res = await model.generateJson(
      {
        system: buildSystemBlocks("interview", [...INTERVIEW_BUNDLES]),
        tier: "primary",
        maxTokens: 4000,
        messages: [
          {
            role: "user",
            content: `Execute method M1-interview-and-draft (Conversational Turn) in the Interviewer register.
You are interviewing ${person.name || "a new colleague"} (${person.role || "colleague"}, ${person.team || "company"}) for Tertius coffee chats.
Goal: warm, brief, one-level-deeper conversation (NOT a form) to uncover: current obsession, 20-min teachable topic, quarterly ask, past lives/side interests, and a question they wish people asked.
Ask ONE concrete follow-up at a time (2-4 sentences max). Never slip into therapy or HR assessment.

Completion rule:
- Set "done": true once you have rich, concrete material on at least 3-4 hooks (typically after 3-5 user replies) OR if the user asks to wrap up/draft now.
- When "done": true, write a warm 1-2 sentence closing line (no new question!) letting them know you have plenty to work with and have drafted their bio & profile for them to edit and approve.
- User replies so far: ${userTurnCount}. (If user replies >= 6, wrap up and set "done": true.)

Conversation so far:
${turns.map((t) => `${t.role === "user" ? person.name || "Participant" : "Tertius"}: ${t.content}`).join("\n")}

Return ONLY valid JSON:
{
  "reply": "Tertius's next single conversational reply (or closing line if done=true)",
  "done": false,
  "hooksCovered": ["obsession", "teachable", "ask", "past_lives", "wish_asked"]
}`,
          },
        ],
      },
      InterviewTurnOutputSchema
    );
    return {
      reply: res.data.reply.trim(),
      done: res.data.done || userTurnCount >= 6,
      hooksCovered: res.data.hooksCovered,
    };
  } catch {
    const prompts = [
      `Great to meet you${person.name ? `, ${person.name}` : ""}. Skip the résumé—what's a problem you're chewing on right now that you haven't quite cracked yet?`,
      `That's a real hook. Flipping it around: what's something you know well enough to teach a curious colleague in 20 minutes over coffee?`,
      `Love that. What would genuinely help you this quarter—an outside perspective, a skill, or someone who's solved a messy version of what you're facing?`,
      `Last one before I draft your bio: any unexpected past lives, side obsessions, or a question you wish people asked you more often?`,
      `This is plenty of rich material—I've drafted your bio and profile so you can tweak every word and choose what's shareable vs. matching-only.`,
    ];
    const done = userTurnCount >= 4;
    return {
      reply: prompts[Math.min(userTurnCount, prompts.length - 1)],
      done,
      hooksCovered: [],
    };
  }
}
