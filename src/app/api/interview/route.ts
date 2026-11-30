import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { asc, eq } from "drizzle-orm";
import { getSessionPersonId } from "@/lib/auth";
import {
  draftProfileFromTranscript,
  generateInterviewReply,
} from "@/lib/agent/interview";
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

    if (body.generateDraft) {
      const draft = await draftProfileFromTranscript(person, turns);
      return NextResponse.json({ draft });
    }

    const reply = await generateInterviewReply(person, turns);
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
