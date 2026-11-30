import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { asc, eq } from "drizzle-orm";
import { withUserAuth } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import {
  draftProfileFromTranscript,
  generateInterviewReply,
} from "@/lib/agent/interview";
import { z } from "zod";

const PostSchema = z.object({
  message: z.string().min(1).max(2000).optional(),
  generateDraft: z.boolean().optional(),
  reset: z.boolean().optional(),
});

export const GET = withUserAuth(async (_req, personId) => {
  const db = getDb();
  const [personRows, turns] = await Promise.all([
    db
      .select({
        id: schema.persons.id,
        name: schema.persons.name,
        role: schema.persons.role,
        team: schema.persons.team,
        email: schema.persons.email,
      })
      .from(schema.persons)
      .where(eq(schema.persons.id, personId))
      .limit(1),
    db
      .select()
      .from(schema.interviewTurns)
      .where(eq(schema.interviewTurns.personId, personId))
      .orderBy(asc(schema.interviewTurns.createdAt)),
  ]);

  const person = personRows[0];
  return NextResponse.json({
    turns,
    needsBasics: !person?.name || !person?.role || !person?.team,
    person: person ?? null,
    teams: getEnv().teams,
  });
});

export const POST = withUserAuth(async (req, personId) => {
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

    if (body.reset) {
      await db
        .delete(schema.interviewTurns)
        .where(eq(schema.interviewTurns.personId, personId));
      return NextResponse.json({ ok: true, reset: true });
    }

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
      return NextResponse.json({ done: true, draft });
    }

    const turnResult = await generateInterviewReply(person, turns);
    await db.insert(schema.interviewTurns).values({
      personId,
      role: "assistant",
      content: turnResult.reply,
    });

    if (turnResult.done) {
      const updatedTurns = [
        ...turns,
        { role: "assistant" as const, content: turnResult.reply },
      ];
      const draft = await draftProfileFromTranscript(person, updatedTurns);
      return NextResponse.json({
        reply: turnResult.reply,
        done: true,
        hooksCovered: turnResult.hooksCovered,
        draft,
      });
    }

    return NextResponse.json({
      reply: turnResult.reply,
      done: false,
      hooksCovered: turnResult.hooksCovered,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Interview error" },
      { status: 400 }
    );
  }
});
