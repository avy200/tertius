import { NextResponse } from "next/server";
import { getDb, schema } from "@/db";
import { eq, inArray } from "drizzle-orm";
import { buildSignedLink, withUserAuth } from "@/lib/auth";
import { respondToProposal } from "@/lib/agent/proposals";
import { generateMatchIntros } from "@/lib/agent/intros";
import { getNotifier } from "@/lib/notifier";
import { formatSlot } from "@/lib/time";
import { z } from "zod";

export const maxDuration = 120;

const BodySchema = z.object({
  action: z.enum(["accept", "other_time", "pass"]),
});

export const POST = withUserAuth(
  async (req: Request, personId: string, context: { params: Promise<{ id: string }> }) => {
    try {
      const { id } = await context.params;
      const { action } = BodySchema.parse(await req.json());
      const result = await respondToProposal({ proposalId: id, personId, action });

      // Post-commit orchestration (outside DB transaction!): generate intros + send confirmation SMS
      if (result.confirmed && result.memberIds && result.slotUtc) {
        await generateMatchIntros(result.matchId);
        const db = getDb();
        const [memberRows, matchRows] = await Promise.all([
          db
            .select()
            .from(schema.persons)
            .where(inArray(schema.persons.id, result.memberIds)),
          db
            .select({ cafeId: schema.matches.cafeId })
            .from(schema.matches)
            .where(eq(schema.matches.id, result.matchId))
            .limit(1),
        ]);
        const cafeId = matchRows[0]?.cafeId;
        const cafeRow = cafeId
          ? (
              await db
                .select({ name: schema.cafes.name, address: schema.cafes.address })
                .from(schema.cafes)
                .where(eq(schema.cafes.id, cafeId))
                .limit(1)
            )[0]
          : undefined;
        const slotLabel = formatSlot(Date.parse(result.slotUtc)).labelNy;
        const cafeSuffix = cafeRow ? ` at ${cafeRow.name} (${cafeRow.address})` : "";
        const notifier = getNotifier();
        for (const person of memberRows) {
          const link = buildSignedLink(`/match/${result.matchId}`, person.id);
          await notifier.sendSms(
            person.id,
            person.phone,
            "match_confirmed",
            `Confirmed! Coffee chat ${slotLabel}${cafeSuffix}. Read your intro & add to calendar: ${link}`
          );
        }
      }

      return NextResponse.json(result);
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to respond" },
        { status: 400 }
      );
    }
  }
);
