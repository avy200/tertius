/**
 * schemas.ts — Strict Zod I/O Contracts for Headless Tertius Passes
 *
 * Every model output is validated against these schemas BEFORE anything executes.
 */

import { z } from "zod";

const stableIdSchema = z.string().regex(/^p_[a-zA-Z0-9_-]+$/, "Must be a stable ID (e.g. p_001)");

// Pass 1: Shortlist
export const ShortlistCandidateSchema = z.object({
  members: z.array(stableIdSchema).min(2).max(3),
  trioOrigin: z.enum(["pair", "by_design", "rescue"]).default("pair"),
  handle: z.string().min(5),
  gap: z.string().min(5),
  offerMeetsAsk: z.string().optional(),
  statusNote: z.string().optional(),
  draftReasoning: z.string().min(10),
});

export const ShortlistOutputSchema = z.object({
  candidates: z.array(ShortlistCandidateSchema).max(20),
  holds: z
    .array(
      z.object({
        personId: stableIdSchema,
        reason: z.string().min(5),
      })
    )
    .default([]),
  nudges: z
    .array(
      z.object({
        personId: stableIdSchema,
        reason: z.string().min(5),
      })
    )
    .default([]),
});

export type ShortlistOutput = z.infer<typeof ShortlistOutputSchema>;

// Pass 2: Decide (Typed Actions)
export const RationaleQuoteSchema = z.object({
  personId: stableIdSchema,
  fieldKey: z.string().min(1),
  quote: z.string().min(3),
});

export const ProposeMatchActionSchema = z.object({
  type: z.literal("propose_match"),
  members: z.array(stableIdSchema).min(2).max(3),
  trioOrigin: z.enum(["pair", "by_design", "rescue"]).default("pair"),
  slotsUtc: z.array(z.string().datetime()).min(1).max(3),
  rationale: z.string().min(15),
  rationaleQuotes: z.array(RationaleQuoteSchema).min(1),
});

export const SendMessageActionSchema = z.object({
  type: z.literal("send_message"),
  personId: stableIdSchema,
  text: z.string().min(5).max(320),
});

export const HoldActionSchema = z.object({
  type: z.literal("hold"),
  personId: stableIdSchema,
  reason: z.string().min(5),
});

export const NoteActionSchema = z.object({
  type: z.literal("note"),
  text: z.string().min(5).max(600),
});

export const WakeMeActionSchema = z.object({
  type: z.literal("wake_me"),
  whenUtc: z.string().datetime(),
  reason: z.string().min(5),
});

export const TertiusActionSchema = z.discriminatedUnion("type", [
  ProposeMatchActionSchema,
  SendMessageActionSchema,
  HoldActionSchema,
  NoteActionSchema,
  WakeMeActionSchema,
]);

export const DecideOutputSchema = z.object({
  actions: z.array(TertiusActionSchema),
});

export type TertiusAction = z.infer<typeof TertiusActionSchema>;
export type DecideOutput = z.infer<typeof DecideOutputSchema>;

// Intro Step 1: Match Brief
export const MatchBriefOutputSchema = z.object({
  whyThisGroup: z.string().min(15),
  openers: z.array(z.string().min(10)).min(2).max(3),
  deeperQuestion: z.string().min(10),
});

// Onboarding: Conversational Turn (agent decides when enough material is gathered)
export const InterviewTurnOutputSchema = z.object({
  reply: z.string().min(5),
  done: z.boolean().default(false),
  hooksCovered: z.array(z.string()).default([]),
});

export type InterviewTurnOutput = z.infer<typeof InterviewTurnOutputSchema>;

// Onboarding: Profile Draft
export const ProfileDraftOutputSchema = z.object({
  bio: z.string().min(20),
  tags: z.array(z.string()).min(1).max(8),
  fields: z
    .array(
      z.object({
        key: z.enum([
          "obsession",
          "teachable",
          "ask",
          "past_lives",
          "wish_asked",
          "matching_brief",
          "private_note",
        ]),
        value: z.string().min(3),
        visibility: z.enum(["shareable", "matching_only"]),
      })
    )
    .min(3),
});
