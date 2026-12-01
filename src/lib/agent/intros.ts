/**
 * intros.ts — Two-Step Consigliere Introduction Generator
 *
 * Step 1 (Match Brief, 1 call per match):
 *   Why this group + 2-3 concrete dialogic openers + 1 deeper second-half question.
 *   Uses ONLY shareable fields of all members (never matching_only fields!).
 *
 * Step 2 (Personal Note, 1 call per recipient):
 *   Inputs assembled via `domain.ts:assembleIntroInputs()` so the recipient sees
 *   their own full profile and ONLY the `shareable` fields of other members.
 */

import { getDb, schema } from "@/db";
import { eq, desc, inArray } from "drizzle-orm";
import { assembleIntroInputs, filterShareableFields, IntroMemberInput } from "@/lib/domain";
import { getModel, type Model } from "@/lib/model";
import { buildSystemBlocks } from "./mindprint";
import { MatchBriefOutputSchema } from "./schemas";
import type { MatchBriefData } from "@/db/schema";

const INTRO_BUNDLES = ["gathering-and-ritual", "conversation-and-status"] as const;

export async function generateMatchIntros(
  matchId: string,
  model: Model = getModel()
): Promise<{
  brief: MatchBriefData;
  introsByRecipient: Record<string, string>;
}> {
  const db = getDb();
  const matchRows = await db.select().from(schema.matches).where(eq(schema.matches.id, matchId)).limit(1);
  const match = matchRows[0];
  if (!match) throw new Error(`Match ${matchId} not found`);

  const memberPersons = await db
    .select()
    .from(schema.persons)
    .where(inArray(schema.persons.id, match.members));

  const allProfiles = await db
    .select()
    .from(schema.profiles)
    .where(inArray(schema.profiles.personId, match.members))
    .orderBy(desc(schema.profiles.version));

  const memberInputs: IntroMemberInput[] = memberPersons.map((p) => {
    const prof = allProfiles.find((pr) => pr.personId === p.id && pr.approvedAt !== null);
    return {
      id: p.id,
      name: p.name,
      role: p.role,
      team: p.team,
      bio: prof?.bio ?? "",
      fields: prof?.fields ?? [],
    };
  });

  // Step 1: Match Brief — strictly shareable fields only for all members (defense in depth!)
  const shareableMembers = memberInputs.map((m) => ({
    id: m.id,
    name: m.name,
    role: m.role,
    team: m.team,
    bio: m.bio,
    shareableFields: filterShareableFields(m.fields),
  }));

  let brief: MatchBriefData;
  try {
    const briefRes = await model.generateJson(
      {
        system: buildSystemBlocks("matching", [...INTRO_BUNDLES]),
        tier: "primary",
        maxTokens: 8000,
        messages: [
          {
            role: "user",
            content: `Execute method M5-consigliere-intro (Step 1: Match Brief).
Match type: ${match.trioOrigin}.
Members (shareable fields only):
${JSON.stringify(shareableMembers, null, 2)}

Return ONLY valid JSON matching:
{
  "whyThisGroup": "string (specific handle + gap, peer framing, no rank)",
  "openers": ["2-3 concrete dialogic prompts — NOT generic topics; if junior/senior pairing, give junior an opener where they hold expertise"],
  "deeperQuestion": "1 exploratory question for the second half of the coffee"
}`,
          },
        ],
      },
      MatchBriefOutputSchema
    );
    brief = briefRes.data;
  } catch {
    // Graceful deterministic fallback if ANTHROPIC_API_KEY is unset in local dev
    const names = shareableMembers.map((m) => m.name).join(" and ");
    brief = {
      whyThisGroup: `A cross-disciplinary coffee bringing ${names} together across ${shareableMembers.map((m) => m.team).join(" & ")}.`,
      openers: [
        `Start with what each of you is chewing on this quarter and where an outside perspective would help.`,
        `Trade a 5-minute story about a past project or side interest that still shapes how you work.`,
      ],
      deeperQuestion: `What is one assumption in your discipline that outsiders immediately question—and are they right?`,
    };
  }

  await db
    .update(schema.matches)
    .set({ brief, updatedAt: new Date() })
    .where(eq(schema.matches.id, matchId));

  // Step 2: Personal Note per recipient — inputs assembled strictly through domain.ts!
  const introsByRecipient: Record<string, string> = {};
  for (const recipient of memberInputs) {
    const safeCtx = assembleIntroInputs(recipient.id, memberInputs);
    let body: string;

    try {
      const noteRes = await model.generate({
        system: buildSystemBlocks("matching", [...INTRO_BUNDLES]),
        tier: "primary",
        maxTokens: 6000,
        messages: [
          {
            role: "user",
            content: `Execute method M5-consigliere-intro (Step 2: Personal Note) in the Consigliere register.
Write a brief, specific, lightly delightful dinner-party intro note addressed to ${safeCtx.recipient.name}.
Rules:
- Plain, warm, peer-to-peer tone — treat everyone as equals without mentioning seniority, "rank at the door", "titles at the door", "phones face-down", or "pick a cafe" (the cafe is already assigned). Keep it natural with zero AI-speak.
- Use ONLY the shareable fields provided for the other member(s).
- Incorporate the Match Brief's openers naturally (prompts, not topics).
- Concise enough to read comfortably on a phone screen (~140-200 words).

Recipient (full profile):
${JSON.stringify(safeCtx.recipient, null, 2)}

Other member(s) (SHAREABLE FIELDS ONLY):
${JSON.stringify(safeCtx.others, null, 2)}

Match Brief:
${JSON.stringify(brief, null, 2)}`,
          },
        ],
      });
      body = noteRes.text.trim();
    } catch {
      const otherNames = safeCtx.others.map((o) => `${o.name} (${o.team})`).join(" and ");
      body = `Hi ${safeCtx.recipient.name},\n\nYou're meeting ${otherNames}.\n\n${brief.whyThisGroup}\n\n**Where to start:**\n${brief.openers.map((o) => `- ${o}`).join("\n")}\n\n**For the second half:** ${brief.deeperQuestion}`;
    }

    introsByRecipient[recipient.id] = body;
    await db
      .insert(schema.intros)
      .values({ matchId, recipientId: recipient.id, body })
      .onConflictDoUpdate({
        target: [schema.intros.matchId, schema.intros.recipientId],
        set: { body },
      });
  }

  return { brief, introsByRecipient };
}
