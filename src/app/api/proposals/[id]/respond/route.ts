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
      let result = await respondToProposal({ proposalId: id, personId, action });

      // Demo persona auto-accept: if a real user accepts and any remaining pending
      // counterparts are seeded `@company.local` demo personas, accept on their behalf
      // so the live demo completes seamlessly in one click.
      if (action === "accept" && !result.confirmed && result.status === "active") {
        const db = getDb();
        const [prop] = await db
          .select({ responses: schema.proposals.responses })
          .from(schema.proposals)
          .where(eq(schema.proposals.id, id))
          .limit(1);
        if (prop) {
          const pendingIds = Object.entries(prop.responses)
            .filter(([pid, r]) => pid !== personId && r.decision === "pending")
            .map(([pid]) => pid);
          if (pendingIds.length > 0) {
            const pendingPersons = await db
              .select({ id: schema.persons.id, email: schema.persons.email })
              .from(schema.persons)
              .where(inArray(schema.persons.id, pendingIds));
            const allDemo =
              pendingPersons.length === pendingIds.length &&
              pendingPersons.every((p) => p.email.endsWith("@company.local"));
            if (allDemo) {
              for (const demo of pendingPersons) {
                result = await respondToProposal({
                  proposalId: id,
                  personId: demo.id,
                  action: "accept",
                });
              }
            }
          }
        }
      }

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
