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
            content: `Draft a warm, observant, clever human bio and private matching brief from ONLY what ${person.name || "the participant"} actually said below (zero fabricated facts, zero assumed pronouns!).

1. "bio": 2–3 short paragraphs separated by escaped \\n\\n inside the JSON string (~100–160 words). Insightful, smart, and human—never stiff résumé-speak or redundant role+team phrasing (e.g. write "Staff Engineer", never "Staff Engineer in Engineering"). Mention their work and where their real expertise shows up, AND weave in who they are outside of work (unexpected curiosities, tastes, obsessions). Frame surprises naturally—NEVER write clunky meta-phrases like "what people don't know about them". Use ONLY their first name or gender-neutral phrasing (NEVER use "he", "she", "his", or "her"). Keep it strictly free of anything they asked to keep private.
2. "matching_brief" field (ALWAYS visibility: "matching_only"): 60–100 words written for Tertius's Matching Modality — distills what energizes them, what kind of counterpart gap/discipline would create spark, and any private context that must NEVER appear in intros.
3. Quiet structured hook fields ("obsession", "teachable", "ask", "past_lives", "wish_asked"): include at least 2 concise strings grounded strictly in the transcript (plus "matching_brief", >= 3 fields total); mark conversational hooks "shareable" and sensitive notes "matching_only". Use valid JSON with properly escaped \\n\\n newlines.

Participant: ${person.name} (${person.role}, ${person.team})
Transcript:
${transcriptText}

Return ONLY valid JSON:
{
  "bio": "2-3 insightful, human paragraphs separated by \\n\\n",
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
  } catch (err) {
    console.warn("[tertius:interview] draftProfileFromTranscript fallback:", err instanceof Error ? err.message : err);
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
            content: `You are chatting one-on-one with ${person.name || "a new colleague"} (${person.role || "colleague"}, ${person.team || "company"}).

Let the conversation feel sharp, affable, and effortless—like two minutes with a perceptive friend at a great dinner party, never a professor or a survey form.
- Keep EVERY turn tight: **1–2 short sentences (~15–40 words total)**. Show quiet, genuine familiarity with their subject in a single understated detail—NEVER write a mini-essay, NEVER open by repeating their words back (e.g. "Birds, oddly enough, is..."), and NEVER praise their answer ("better answer than I could have hoped for", "Amazing!", "Love that!").
- If a short reply looks like a typo or is genuinely ambiguous (e.g. "bids" vs "birds"), clarify lightly in one short playful line rather than analyzing both meanings.
- Pull out the underlying thread across earlier beats and let it flow naturally into a fresh territory (their craft, a work puzzle, another taste or discipline). React naturally if they laugh or give a dry remark. End with ONE clean open question—NEVER an either/or double question ("Is this X, or do you Y?").
- User replies so far: ${userTurnCount}. Set "done": true once you have a vivid, multi-dimensional sense of them (typically 3–5 replies, or if they ask to wrap up; always wrap at >= 6). When "done": true, close warmly in 1–2 sentences with no new question.

Conversation so far:
${turns.map((t) => `${t.role === "user" ? person.name || "Participant" : "Tertius"}: ${t.content}`).join("\n")}

Return ONLY valid JSON:
{
  "reply": "Tertius's next natural conversational reply (or closing line if done=true)",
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
      `Good to meet you${person.name ? `, ${person.name}` : ""}. What's something you've been genuinely curious about lately, at work or outside it?`,
      `Are there any books, films, or rabbit holes you've been pulled into recently?`,
      `On the work side, what's the most interesting puzzle sitting on your desk this month?`,
      `If you had 20 minutes over coffee to introduce someone to a craft or topic you know well, what would you pick?`,
      `That gives me plenty to work with—I've drafted your bio and profile so you can shape every word and choose what stays private.`,
    ];
    const done = userTurnCount >= 4;
    return {
      reply: prompts[Math.min(userTurnCount, prompts.length - 1)],
      done,
      hooksCovered: [],
    };
  }
}

const DONE_SENTINEL = "[[DONE]]";

/**
 * Streaming counterpart to `generateInterviewReply` for live chat UI.
 * Streams plain conversational prose directly to `onDelta` while holding back
 * a tiny trailing window so an optional final `[[DONE]]` sentinel never flashes.
 */
export async function streamInterviewReply(
  person: InterviewParticipant,
  turns: InterviewTurnItem[],
  onDelta: (delta: string) => void,
  model: Model = getModel()
): Promise<InterviewTurnOutput> {
  const userTurnCount = turns.filter((t) => t.role === "user").length;
  const req = {
    system: buildSystemBlocks("interview", [...INTERVIEW_BUNDLES]),
    tier: "primary" as const,
    maxTokens: 2000,
    messages: [
      {
        role: "user" as const,
        content: `You are chatting one-on-one with ${person.name || "a new colleague"} (${person.role || "colleague"}, ${person.team || "company"}).

Let the conversation feel sharp, affable, and effortless—like two minutes with a perceptive friend at a great dinner party, never a professor or a survey form.
- Keep EVERY turn tight: **1–2 short sentences (~15–40 words total)**. Show quiet, genuine familiarity with their subject in a single understated detail—NEVER write a mini-essay, NEVER open by repeating their words back (e.g. "Birds, oddly enough, is..."), and NEVER praise their answer ("better answer than I could have hoped for", "Amazing!", "Love that!").
- If a short reply looks like a typo or is genuinely ambiguous (e.g. "bids" vs "birds"), clarify lightly in one short playful line rather than analyzing both meanings.
- Pull out the underlying thread across earlier beats and let it flow naturally into a fresh territory (their craft, a work puzzle, another taste or discipline). React naturally if they laugh or give a dry remark. End with ONE clean open question—NEVER an either/or double question ("Is this X, or do you Y?").
- User replies so far: ${userTurnCount}. Once you have a vivid, multi-dimensional sense of them (typically 3–5 replies, or if they ask to wrap up; always wrap at >= 6), close warmly in 1–2 sentences with no new question and put ${DONE_SENTINEL} on its own final line.

Conversation so far:
${turns.map((t) => `${t.role === "user" ? person.name || "Participant" : "Tertius"}: ${t.content}`).join("\n")}

Respond with ONLY Tertius's next natural conversational reply in plain text (no JSON, no quotes, no speaker prefix). Append ${DONE_SENTINEL} on a new final line ONLY when ready to wrap up.`,
      },
    ],
  };

  let pending = "";
  let emittedLength = 0;
  const holdback = DONE_SENTINEL.length + 2;

  const pushChunk = (chunk: string) => {
    pending += chunk;
    if (pending.length > holdback) {
      const safe = pending.slice(0, pending.length - holdback);
      pending = pending.slice(pending.length - holdback);
      emittedLength += safe.length;
      onDelta(safe);
    }
  };

  try {
    const res = model.generateStream
      ? await model.generateStream(req, pushChunk)
      : await model.generate(req).then((r) => {
          pushChunk(r.text);
          return r;
        });

    // Flush remaining buffered tail after stripping any trailing [[DONE]] sentinel
    const sentinelRegex = /\s*\[\[DONE\]\]\s*$/i;
    const hasSentinel = sentinelRegex.test(res.text);
    const cleanFull = res.text.replace(sentinelRegex, "").trim();
    const tail = pending.replace(sentinelRegex, "");
    const cleanTail = emittedLength === 0 ? cleanFull : tail.trimEnd();
    if (cleanTail) {
      onDelta(cleanTail);
    }

    return {
      reply: cleanFull,
      done: hasSentinel || userTurnCount >= 6,
      hooksCovered: [],
    };
  } catch (err) {
    console.warn(
      "[tertius:interview] streamInterviewReply fallback:",
      err instanceof Error ? err.message : err
    );
    const fallback = await generateInterviewReply(person, turns, model);
    if (emittedLength === 0 && fallback.reply) {
      onDelta(fallback.reply);
    }
    return fallback;
  }
}
