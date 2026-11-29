import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { asc, eq } from "drizzle-orm";
import { getSessionPersonId } from "@/lib/auth";
import { callTertiusClaude } from "@/lib/tertius/mindprint";
import { ProfileDraftOutputSchema, extractJsonFromModelText } from "@/lib/tertius/schemas";
import { z } from "zod";

const PostSchema = z.object({
  message: z.string().min(1).max(2000).optional(),
  generateDraft: z.boolean().optional(),
});

export async function GET(req: Request) {
  const personId = await getSessionPersonId(req);
  if (!personId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getDb();
  const turns = await db
    .select()
    .from(schema.interviewTurns)
    .where(eq(schema.interviewTurns.personId, personId))
    .orderBy(asc(schema.interviewTurns.createdAt));

  return NextResponse.json({ turns });
}

export async function POST(req: Request) {
  const personId = await getSessionPersonId(req);
  if (!personId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = PostSchema.parse(await req.json());
    const db = getDb();

    const personRows = await db
      .select()
      .from(schema.persons)
      .where(eq(schema.persons.id, personId))
      .limit(1);
    const person = personRows[0];
    if (!person) return NextResponse.json({ error: "Not found" }, { status: 404 });

    if (body.message) {
      await db.insert(schema.interviewTurns).values({
        personId,
        role: "user",
        content: body.message,
      });
    }

    const turns = await db
      .select()
      .from(schema.interviewTurns)
      .where(eq(schema.interviewTurns.personId, personId))
      .orderBy(asc(schema.interviewTurns.createdAt));

    // Draft profile from interview transcript
    if (body.generateDraft) {
      const transcriptText = turns.map((t) => `${t.role.toUpperCase()}: ${t.content}`).join("\n\n");
      let draft;
      try {
        const res = await callTertiusClaude({
          bundles: ["conversation-and-status", "gathering-and-ritual"],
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
          maxTokens: 1200,
        });
        draft = ProfileDraftOutputSchema.parse(extractJsonFromModelText(res.text));
      } catch {
        const userMsgs = turns.filter((t) => t.role === "user").map((t) => t.content);
        draft = {
          bio: userMsgs[0]?.slice(0, 220) || `${person.role} on ${person.team} curious about cross-disciplinary conversations.`,
          tags: [person.team.toLowerCase(), "coffee-chats"],
          fields: [
            { key: "obsession" as const, value: userMsgs[0] ?? "Current problem I'm chewing on", visibility: "shareable" as const },
            { key: "teachable" as const, value: userMsgs[1] ?? `20-minute crash course on ${person.role}`, visibility: "shareable" as const },
            { key: "ask" as const, value: userMsgs[2] ?? "Fresh perspective from outside my team", visibility: "shareable" as const },
          ],
        };
      }
      return NextResponse.json({ draft });
    }

    // Conversational interview turn
    let reply: string;
    try {
      const res = await callTertiusClaude({
        bundles: ["conversation-and-status", "gathering-and-ritual"],
        model: "claude-haiku-4-5-20251001",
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
        maxTokens: 400,
      });
      reply = res.text.trim();
    } catch {
      const count = turns.filter((t) => t.role === "user").length;
      const prompts = [
        `Great to meet you, ${person.name}. Skip the résumé—what's a problem you're chewing on right now that you haven't quite cracked yet?`,
        `That's a real hook. Flipping it around: what's something you know well enough to teach a curious colleague in 20 minutes over coffee?`,
        `Love that. What would genuinely help you this quarter—an outside perspective, a skill, or someone who's solved a messy version of what you're facing?`,
        `Last one before I draft your profile: any unexpected past lives, side obsessions, or a question you wish people asked you more often?`,
        `I have plenty of rich material here. Hit "Draft My Profile" whenever you're ready and you can edit every word and toggle what's shareable vs. matching-only.`,
      ];
      reply = prompts[Math.min(count, prompts.length - 1)];
    }

    await db.insert(schema.interviewTurns).values({
      personId,
      role: "assistant",
      content: reply,
    });

    return NextResponse.json({ reply });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Interview error" },
      { status: 400 }
    );
  }
}
