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
const INTERVIEW_TURN_MAX_TOKENS = 2000;
const DONE_SENTINEL = "[[DONE]]";

function buildInterviewTurnPrompt(
  person: InterviewParticipant,
  turns: InterviewTurnItem[],
  mode: "json" | "stream",
  roomThemes?: string[]
): string {
  const userTurnCount = turns.filter((t) => t.role === "user").length;
  const themesLine =
    roomThemes && roomThemes.length > 0
      ? `\n- Subtle background compass — broad topics currently alive in the room (NEVER mention who, NEVER say "others here are into X", and never force them; only let them inform a natural tangent if one opens): ${roomThemes.slice(0, 15).join(", ")}.`
      : "";
  const wrapStep1 =
    mode === "json"
      ? `DO NOT set "done": true yet.`
      : `DO NOT append ${DONE_SENTINEL} yet.`;
  const wrapStep2 =
    mode === "json"
      ? `set "done": true.`
      : `put ${DONE_SENTINEL} on its own final line.`;
  const outputFormat =
    mode === "json"
      ? `Return ONLY valid JSON:
{
  "reply": "Tertius's next natural conversational reply (or closing line if done=true)",
  "done": false,
  "hooksCovered": ["obsession", "teachable", "ask", "past_lives", "wish_asked"]
}`
      : `Respond with ONLY Tertius's next natural conversational reply in plain text (no JSON, no quotes, no speaker prefix). Append ${DONE_SENTINEL} on a new final line ONLY on the final closing beat.`;

  return `You are chatting one-on-one with ${person.name || "a new colleague"} (${person.role || "colleague"}, ${person.team || "company"}).

Let the conversation feel sharp, affable, and effortless—like two minutes with a perceptive friend at a great dinner party, never a professor or a survey form.
- Keep EVERY turn tight: **1–2 short sentences (~15–40 words total)**. Show quiet, genuine familiarity with their subject in a single understated detail—NEVER write a mini-essay, NEVER open by repeating their words back (e.g. "Birds, oddly enough, is..."), and NEVER praise their answer ("better answer than I could have hoped for", "Amazing!", "Love that!").
- If a short reply looks like a typo or is genuinely ambiguous (e.g. "bids" vs "birds"), clarify lightly in one short playful line rather than analyzing both meanings.
- If they mention a recent book, film, exhibit, or public concept you're unsure of, you may do at most ONE quick web search on that public title/concept only—NEVER search personal names or private details.${themesLine}
- Pull out the underlying thread across earlier beats and let it flow naturally into a fresh territory (their craft, a work puzzle, another taste or discipline). React naturally if they laugh or give a dry remark. End with ONE clean open question—NEVER an either/or double question ("Is this X, or do you Y?").
- User replies so far: ${userTurnCount}. Wrapping up (THE USER ALWAYS HAS THE LAST WORD):
  - **Only close when the user confirms they are done:** NEVER ${wrapStep2.replace(/\.$/, "")} unless the user's latest message explicitly says they are done, ready to wrap up, have nothing else to add, or have to run.
  - **Gentle check-in:** Once you have a vivid, multi-dimensional sense of them (typically 4–5 replies), ${wrapStep1} Instead, let them know warmly that you feel like you have enough for an initial bio and ask if there's anything else they'd like to add before you put it together.
  - **If they add more instead of confirming:** Stay in the conversation! Engage warmly with what they just shared, and when it feels complete again, ask if they're ready to draft — still ${wrapStep1}
  - **Final closing beat:** ONLY after the user's latest reply confirms they're done / ready to wrap up (e.g. "all good", "that's it", "let's wrap up", "draft it", "gotta run"), close warmly in 1 short sentence with **zero questions** and ${wrapStep2}

Conversation so far:
${turns.map((t) => `${t.role === "user" ? person.name || "Participant" : "Tertius"}: ${t.content}`).join("\n")}

${outputFormat}`;
}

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

1. "bio": 2–3 short paragraphs separated by escaped \\n\\n inside the JSON string (~100–160 words). Insightful, smart, and human—never stiff résumé-speak, never invent a role/title not explicitly given, and never use redundant role+team phrasing. Mention their work and where their real expertise shows up, AND weave in who they are outside of work (unexpected curiosities, tastes, obsessions). Frame surprises naturally—NEVER write clunky meta-phrases like "what people don't know about them". Use ONLY their first name or gender-neutral phrasing (NEVER use "he", "she", "his", or "her"). Keep it strictly free of anything they asked to keep private.
2. "matching_brief" field (ALWAYS visibility: "matching_only"): 60–100 words written for Tertius's Matching Modality — distills what energizes them, what kind of counterpart gap/discipline would create spark, and any private context that must NEVER appear in intros.
3. Quiet structured hook fields ("obsession", "teachable", "ask", "past_lives", "wish_asked"): include at least 2 concise strings grounded strictly in the transcript (plus "matching_brief", >= 3 fields total); mark conversational hooks "shareable" and sensitive notes "matching_only". Keep "tags" to 3–6 concise lowercase tags (strictly <= 8). Use valid JSON with properly escaped \\n\\n newlines.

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
  model: Model = getModel(),
  opts?: { roomThemes?: string[] }
): Promise<InterviewTurnOutput> {
  const userTurnCount = turns.filter((t) => t.role === "user").length;
  try {
    const res = await model.generateJson(
      {
        system: buildSystemBlocks("interview", [...INTERVIEW_BUNDLES]),
        tier: "primary",
        maxTokens: INTERVIEW_TURN_MAX_TOKENS,
        enableWebSearch: true,
        messages: [
          {
            role: "user",
            content: buildInterviewTurnPrompt(person, turns, "json", opts?.roomThemes),
          },
        ],
      },
      InterviewTurnOutputSchema
    );
    const cleanReply = res.data.reply.trim();
    // User always has the last word: never signal done if Tertius is still asking a question,
    // and never force-close on a fixed turn count.
    const safeDone = res.data.done && !cleanReply.endsWith("?");
    return {
      reply: cleanReply,
      done: safeDone,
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

/**
 * Streaming counterpart to `generateInterviewReply` for live chat UI.
 * Streams plain conversational prose directly to `onDelta` while holding back
 * a tiny trailing window so an optional final `[[DONE]]` sentinel never flashes.
 */
export async function streamInterviewReply(
  person: InterviewParticipant,
  turns: InterviewTurnItem[],
  onDelta: (delta: string) => void,
  model: Model = getModel(),
  opts?: { roomThemes?: string[] }
): Promise<InterviewTurnOutput> {
  const userTurnCount = turns.filter((t) => t.role === "user").length;
  const req = {
    system: buildSystemBlocks("interview", [...INTERVIEW_BUNDLES]),
    tier: "primary" as const,
    maxTokens: INTERVIEW_TURN_MAX_TOKENS,
    enableWebSearch: true,
    messages: [
      {
        role: "user" as const,
        content: buildInterviewTurnPrompt(person, turns, "stream", opts?.roomThemes),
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

    // User always has the last word: never signal done if Tertius is still asking a question,
    // and never force-close on a fixed turn count.
    const safeDone = hasSentinel && !cleanFull.endsWith("?");
    return {
      reply: cleanFull,
      done: safeDone,
      hooksCovered: [],
    };
  } catch (err) {
    console.warn(
      "[tertius:interview] streamInterviewReply fallback:",
      err instanceof Error ? err.message : err
    );
    const fallback = await generateInterviewReply(person, turns, model, opts);
    if (emittedLength === 0 && fallback.reply) {
      onDelta(fallback.reply);
    }
    return fallback;
  }
}

/**
 * Extracts structured matching hooks & tags from a self-written bio without
 * altering a single word of the participant's bio. Any optional private note
 * is stored strictly as `visibility: "matching_only"`.
 */
export async function extractHooksFromSelfBio(
  person: InterviewParticipant,
  bio: string,
  privateNote?: string,
  model: Model = getModel()
): Promise<ProfileDraft> {
  const cleanBio = bio.trim();
  const cleanPrivate = privateNote?.trim() ?? "";

  try {
    // Privacy isolation: NEVER pass `cleanPrivate` to the LLM call that generates
    // public `tags` and `shareable` fields — append `cleanPrivate` deterministically
    // as `matching_only` metadata after the LLM returns.
    const res = await model.generateJson(
      {
        system: buildSystemBlocks("interview", [...INTERVIEW_BUNDLES]),
        tier: "primary",
        maxTokens: 2500,
        messages: [
          {
            role: "user",
            content: `A colleague (${person.name || "Colleague"}, ${person.role || "Colleague"}, ${person.team || "Company"}) wrote their own bio directly instead of doing an interview.

Extract structured matching hooks and concise topic tags from their bio. Do NOT rewrite their bio — echo it back verbatim in "bio".
- Only include shareable fields ("obsession", "teachable", "ask", "past_lives", "wish_asked") that are clearly grounded in their bio.
- Include a concise "matching_brief" field with visibility "matching_only" summarizing what kind of counterpart would spark a great conversation.

Self-written bio:
${cleanBio}

Return ONLY valid JSON:
{
  "bio": "verbatim copy of their bio",
  "tags": ["3-6 lowercase concise topic tags"],
  "fields": [
    { "key": "obsession" | "teachable" | "ask" | "past_lives" | "wish_asked" | "matching_brief", "value": "string", "visibility": "shareable" | "matching_only" }
  ]
}`,
          },
        ],
      },
      ProfileDraftOutputSchema
    );

    const fields: ProfileDraft["fields"] = res.data.fields
      .filter((f) => f.key !== "private_note")
      .map((f) =>
        f.key === "matching_brief"
          ? { ...f, visibility: "matching_only" as const }
          : f
      );

    if (cleanPrivate) {
      const briefIdx = fields.findIndex((f) => f.key === "matching_brief");
      if (briefIdx >= 0) {
        const combined = `${fields[briefIdx].value.trim()} Private note: ${cleanPrivate}`;
        fields[briefIdx] = {
          ...fields[briefIdx],
          value: combined.length <= 600 ? combined : combined.slice(0, 600),
          visibility: "matching_only",
        };
      } else {
        fields.push({
          key: "matching_brief",
          value: cleanPrivate,
          visibility: "matching_only",
        });
      }
      fields.push({
        key: "private_note",
        value: cleanPrivate,
        visibility: "matching_only",
      });
    }

    return {
      bio: cleanBio, // always preserve user's verbatim self-authored bio
      tags: res.data.tags,
      fields,
    };
  } catch {
    const fallbackFields: ProfileDraft["fields"] = [
      {
        key: "matching_brief",
        value: cleanPrivate || "Self-authored bio; match on bio themes and cross-team curiosity.",
        visibility: "matching_only",
      },
    ];
    if (cleanPrivate) {
      fallbackFields.push({
        key: "private_note",
        value: cleanPrivate,
        visibility: "matching_only",
      });
    }
    return {
      bio: cleanBio,
      tags: [person.team?.toLowerCase() || "colleague", "coffee-chats"],
      fields: fallbackFields,
    };
  }
}
