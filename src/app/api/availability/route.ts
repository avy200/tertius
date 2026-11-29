import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { eq } from "drizzle-orm";
import { getSessionPersonId } from "@/lib/auth";
import { z } from "zod";

const AvailabilitySchema = z.object({
  rules: z.array(
    z.object({
      weekday: z.number().int().min(1).max(7),
      startLocal: z.string().regex(/^\d{2}:\d{2}$/),
      endLocal: z.string().regex(/^\d{2}:\d{2}$/),
    })
  ),
  exceptions: z
    .array(
      z.object({
        startUtc: z.string().datetime(),
        endUtc: z.string().datetime(),
        kind: z.enum(["away", "extra"]),
        note: z.string().max(120).optional(),
      })
    )
    .optional(),
});

export async function PUT(req: Request) {
  const personId = await getSessionPersonId(req);
  if (!personId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = AvailabilitySchema.parse(await req.json());
    const db = getDb();

    await db.transaction(async (tx) => {
      await tx.delete(schema.availabilityRules).where(eq(schema.availabilityRules.personId, personId));
      for (const r of body.rules) {
        if (r.endLocal > r.startLocal) {
          await tx.insert(schema.availabilityRules).values({
            personId,
            weekday: r.weekday,
            startLocal: r.startLocal,
            endLocal: r.endLocal,
          });
        }
      }

      if (body.exceptions) {
        await tx
          .delete(schema.availabilityExceptions)
          .where(eq(schema.availabilityExceptions.personId, personId));
        for (const ex of body.exceptions) {
          await tx.insert(schema.availabilityExceptions).values({
            personId,
            startUtc: new Date(ex.startUtc),
            endUtc: new Date(ex.endUtc),
            kind: ex.kind,
            note: ex.note,
          });
        }
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid availability" },
      { status: 400 }
    );
  }
}
