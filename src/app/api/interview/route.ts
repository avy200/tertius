import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { asc, eq } from "drizzle-orm";
import { withUserAuth } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import {
  draftProfileFromTranscript,
  generateInterviewReply,
  streamInterviewReply,
} from "@/lib/agent/interview";
import { getAnonymizedRoomThemes } from "@/lib/agent/snapshot";
import { z } from "zod";

const PostSchema = z.object({
  message: z.string().min(1).max(2000).optional(),
  generateDraft: z.boolean().optional(),
  reset: z.boolean().optional(),
  stream: z.boolean().optional(),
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

    // Anonymized aggregate room theme cloud (zero names, teams, profiles, or private fields).
    const roomThemes = await getAnonymizedRoomThemes(personId);

    if (body.stream) {
      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          const send = (payload: Record<string, unknown>) => {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
          };
          try {
            const turnResult = await streamInterviewReply(
              person,
              turns,
              (delta) => {
                send({ type: "delta", text: delta });
              },
              undefined,
              { roomThemes }
            );
            if (!turnResult.done) {
              await db.insert(schema.interviewTurns).values({
                personId,
                role: "assistant",
                content: turnResult.reply,
              });
            }
            send({
              type: "done",
              reply: turnResult.reply,
              done: turnResult.done,
              readyToDraft: turnResult.done,
              hooksCovered: turnResult.hooksCovered,
            });
          } catch (err) {
            send({
              type: "error",
              error: err instanceof Error ? err.message : "Interview stream error",
            });
          } finally {
            controller.close();
          }
        },
      });

      return new Response(readable, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    const turnResult = await generateInterviewReply(person, turns, undefined, { roomThemes });
    if (!turnResult.done) {
      await db.insert(schema.interviewTurns).values({
        personId,
        role: "assistant",
        content: turnResult.reply,
      });
    }

    return NextResponse.json({
      reply: turnResult.reply,
      done: turnResult.done,
      readyToDraft: turnResult.done,
      hooksCovered: turnResult.hooksCovered,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Interview error" },
      { status: 400 }
    );
  }
});
