/**
 * interview.ts — Onboarding Interview & Profile Drafting (Method M1)
 *
 * Keeps all interview prompting, model calls, and deterministic local-dev
 * fallbacks inside `src/lib/agent/` so `src/app/api/interview/route.ts`
 * stays a thin I/O layer.
 */

import { getModel, type Model } from "@/lib/model";
import { buildSystemBlocks } from "./mindprint";
import { ProfileDraftOutputSchema } from "./schemas";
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
        system: buildSystemBlocks([...INTERVIEW_BUNDLES]),
        tier: "primary",
        maxTokens: 8000,
        messages: [
          {
            role: "user",
            content: `Execute method M1-interview-and-draft (Draft Profile step) in the Interviewer register.
Draft a structured profile and short bio in ${person.name}'s own voice from ONLY what they actually said below (zero fabricated facts!). Mark sensitive or career-transition notes as "matching_only", and conversational hooks as "shareable".

Participant: ${person.name} (${person.role}, ${person.team})
Transcript:
${transcriptText}

Return ONLY valid JSON:
{
  "bio": "2-3 sentences in their voice",
  "tags": ["3-6 lowercase tags"],
  "fields": [
    { "key": "obsession", "value": "...", "visibility": "shareable" },
    { "key": "teachable", "value": "...", "visibility": "shareable" },
    { "key": "ask", "value": "...", "visibility": "shareable" },
    { "key": "past_lives", "value": "...", "visibility": "shareable" },
    { "key": "wish_asked", "value": "...", "visibility": "shareable" }
  ]
}`,
          },
        ],
      },
      ProfileDraftOutputSchema
    );
    return res.data;
  } catch {
    const userMsgs = turns.filter((t) => t.role === "user").map((t) => t.content);
    return {
      bio:
        userMsgs[0]?.slice(0, 220) ||
        `${person.role} on ${person.team} curious about cross-disciplinary conversations.`,
      tags: [person.team.toLowerCase(), "coffee-chats"],
      fields: [
        {
          key: "obsession",
          value: userMsgs[0] ?? "Current problem I'm chewing on",
          visibility: "shareable",
        },
        {
          key: "teachable",
          value: userMsgs[1] ?? `20-minute crash course on ${person.role}`,
          visibility: "shareable",
        },
        {
          key: "ask",
          value: userMsgs[2] ?? "Fresh perspective from outside my team",
          visibility: "shareable",
        },
      ],
    };
  }
}

export async function generateInterviewReply(
  person: InterviewParticipant,
  turns: InterviewTurnItem[],
  model: Model = getModel()
): Promise<string> {
  try {
    const res = await model.generate({
      system: buildSystemBlocks([...INTERVIEW_BUNDLES]),
      tier: "fast",
      maxTokens: 4000,
      messages: [
        {
          role: "user",
          content: `Execute method M1-interview-and-draft (Conversational Turn) in the Interviewer register.
You are interviewing ${person.name} (${person.role}, ${person.team}) for Tertius coffee chats.
Goal: warm, brief, one-level-deeper conversation (NOT a form) to uncover: current obsession, 20-min teachable topic, quarterly ask, past lives/side interests, and a question they wish people asked. Ask ONE concrete follow-up at a time (2-4 sentences max). Never slip into therapy or HR assessment.

Conversation so far:
${turns.map((t) => `${t.role === "user" ? person.name : "Tertius"}: ${t.content}`).join("\n")}

Respond with Tertius's next single conversational reply:`,
        },
      ],
    });
    return res.text.trim();
  } catch {
    const count = turns.filter((t) => t.role === "user").length;
    const prompts = [
      `Great to meet you, ${person.name}. Skip the résumé—what's a problem you're chewing on right now that you haven't quite cracked yet?`,
      `That's a real hook. Flipping it around: what's something you know well enough to teach a curious colleague in 20 minutes over coffee?`,
      `Love that. What would genuinely help you this quarter—an outside perspective, a skill, or someone who's solved a messy version of what you're facing?`,
      `Last one before I draft your profile: any unexpected past lives, side obsessions, or a question you wish people asked you more often?`,
      `I have plenty of rich material here. Hit "Draft My Profile" whenever you're ready and you can edit every word and toggle what's shareable vs. matching-only.`,
    ];
    return prompts[Math.min(count, prompts.length - 1)];
  }
}
