import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  serial,
  real,
} from "drizzle-orm/pg-core";
import type { ProfileField, MatchStatus, PersonStatus } from "../lib/domain";

// ---------------------------------------------------------------------------
// 1. Person — stable ID (`p_001`..`p_100`) is what Tertius sees
// ---------------------------------------------------------------------------
export const persons = pgTable("persons", {
  id: text("id").primaryKey(), // e.g., "p_001"
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone").notNull().unique(), // E.164 e.g. "+12125550101"
  role: text("role").notNull(),
  team: text("team").notNull(),
  seniority: text("seniority").notNull().default("mid"), // junior | mid | senior | exec
  tz: text("tz").notNull().default("America/New_York"),
  status: text("status").$type<PersonStatus>().notNull().default("active"),
  optedIn: boolean("opted_in").notNull().default(true),
  slowResponderFlag: boolean("slow_responder_flag").notNull().default(false),
  waitingSince: timestamp("waiting_since", { withTimezone: true }).defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 2. Profile — versioned; only approved versions enter snapshots
// ---------------------------------------------------------------------------
export const profiles = pgTable("profiles", {
  id: serial("id").primaryKey(),
  personId: text("person_id")
    .notNull()
    .references(() => persons.id, { onDelete: "cascade" }),
  version: integer("version").notNull().default(1),
  fields: jsonb("fields").$type<ProfileField[]>().notNull(),
  bio: text("bio").notNull(),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 3. InterviewTurn — never exposed in any admin/diag API
// ---------------------------------------------------------------------------
export const interviewTurns = pgTable("interview_turns", {
  id: serial("id").primaryKey(),
  personId: text("person_id")
    .notNull()
    .references(() => persons.id, { onDelete: "cascade" }),
  role: text("role").$type<"user" | "assistant">().notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 4. AvailabilityRule — recurring local windows in America/New_York
// ---------------------------------------------------------------------------
export const availabilityRules = pgTable("availability_rules", {
  id: serial("id").primaryKey(),
  personId: text("person_id")
    .notNull()
    .references(() => persons.id, { onDelete: "cascade" }),
  weekday: integer("weekday").notNull(), // 1=Mon .. 7=Sun
  startLocal: text("start_local").notNull(), // "HH:mm"
  endLocal: text("end_local").notNull(), // "HH:mm"
});

// ---------------------------------------------------------------------------
// 5. AvailabilityException — dated UTC overrides (away | extra)
// ---------------------------------------------------------------------------
export const availabilityExceptions = pgTable("availability_exceptions", {
  id: serial("id").primaryKey(),
  personId: text("person_id")
    .notNull()
    .references(() => persons.id, { onDelete: "cascade" }),
  startUtc: timestamp("start_utc", { withTimezone: true }).notNull(),
  endUtc: timestamp("end_utc", { withTimezone: true }).notNull(),
  kind: text("kind").$type<"away" | "extra">().notNull(),
  note: text("note"),
});

// ---------------------------------------------------------------------------
// 6. Cafe — live-state Herald Square meeting points (seeded from repo)
// ---------------------------------------------------------------------------
export const cafes = pgTable("cafes", {
  id: text("id").primaryKey(), // slug e.g. "grace-street"
  name: text("name").notNull(),
  address: text("address").notNull(),
  crossStreet: text("cross_street").notNull(),
  mapsUrl: text("maps_url").notNull(),
  active: boolean("active").notNull().default(true),
});

// ---------------------------------------------------------------------------
// 7. Match — pair or trio (by_design | rescue)
// ---------------------------------------------------------------------------
export interface MatchBriefData {
  whyThisGroup: string;
  openers: string[];
  deeperQuestion: string;
}

export const matches = pgTable("matches", {
  id: text("id").primaryKey(), // e.g., "m_..."
  members: jsonb("members").$type<string[]>().notNull(),
  status: text("status").$type<MatchStatus>().notNull().default("proposed"),
  trioOrigin: text("trio_origin").$type<"pair" | "by_design" | "rescue">().notNull().default("pair"),
  rationale: text("rationale").notNull(),
  rationaleQuotes: jsonb("rationale_quotes")
    .$type<Array<{ personId: string; fieldKey: string; quote: string }>>()
    .notNull()
    .default([]),
  brief: jsonb("brief").$type<MatchBriefData | null>(),
  cafeId: text("cafe_id").references(() => cafes.id),
  menuOrder: jsonb("menu_order").$type<string[]>().notNull().default([]),
  cafeSetBy: text("cafe_set_by"),
  createdByRun: text("created_by_run"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 8. Proposal — one live proposal per person
// ---------------------------------------------------------------------------
export interface ProposalResponse {
  decision: "pending" | "accepted" | "other_time" | "passed";
  selectedSlotUtc?: string;
  otherTimeCount: number;
  respondedAt?: string;
}

export const proposals = pgTable("proposals", {
  id: text("id").primaryKey(),
  matchId: text("match_id")
    .notNull()
    .references(() => matches.id, { onDelete: "cascade" }),
  slotOptionsUtc: jsonb("slot_options_utc").$type<string[]>().notNull(),
  currentSlotIndex: integer("current_slot_index").notNull().default(0),
  responses: jsonb("responses").$type<Record<string, ProposalResponse>>().notNull(),
  workflowId: text("workflow_id"),
  status: text("status")
    .$type<"active" | "confirmed" | "passed" | "expired" | "rescheduling">()
    .notNull()
    .default("active"),
  nudgeSentAt: timestamp("nudge_sent_at", { withTimezone: true }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 9. Booking — unique per person and slot so double-booking is impossible
// ---------------------------------------------------------------------------
export const bookings = pgTable(
  "bookings",
  {
    id: serial("id").primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    personId: text("person_id")
      .notNull()
      .references(() => persons.id, { onDelete: "cascade" }),
    slotUtc: timestamp("slot_utc", { withTimezone: true }).notNull(),
    icsUid: text("ics_uid").notNull(),
    icsSequence: integer("ics_sequence").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("bookings_person_slot_uidx").on(table.personId, table.slotUtc)]
);

// ---------------------------------------------------------------------------
// 10. Intro — one personal consigliere note per recipient
// ---------------------------------------------------------------------------
export const intros = pgTable(
  "intros",
  {
    id: serial("id").primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    recipientId: text("recipient_id")
      .notNull()
      .references(() => persons.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("intros_match_recipient_uidx").on(table.matchId, table.recipientId)]
);

// ---------------------------------------------------------------------------
// 11. Feedback — post-chat spark (1-5) + "who else should either of you meet?"
// ---------------------------------------------------------------------------
export const feedback = pgTable(
  "feedback",
  {
    id: serial("id").primaryKey(),
    matchId: text("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    personId: text("person_id").references(() => persons.id, { onDelete: "set null" }), // nullable for anonymized deletion
    spark: integer("spark").notNull(), // 1-5
    whoElse: jsonb("who_else").$type<string[]>().notNull().default([]),
    note: text("note"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("feedback_match_person_uidx").on(table.matchId, table.personId)]
);

// ---------------------------------------------------------------------------
// 12. AgentRun — full provenance, replay, and evals
// ---------------------------------------------------------------------------
export const agentRuns = pgTable("agent_runs", {
  id: text("id").primaryKey(),
  trigger: text("trigger").notNull(),
  status: text("status")
    .$type<"running" | "completed" | "failed">()
    .notNull()
    .default("completed"),
  stage: text("stage")
    .$type<"queued" | "snapshot" | "pass1" | "slots" | "pass2" | "executing" | "done">()
    .notNull()
    .default("done"),
  error: text("error"),
  snapshotHash: text("snapshot_hash").notNull(),
  promptVersion: text("prompt_version").notNull(),
  model: text("model").notNull(),
  input: jsonb("input").notNull(),
  shortlistOutput: jsonb("shortlist_output"),
  slotsComputed: jsonb("slots_computed"),
  output: jsonb("output"),
  actionsExecuted: jsonb("actions_executed").$type<unknown[]>().notNull().default([]),
  actionsRejected: jsonb("actions_rejected")
    .$type<Array<{ action: unknown; rule: string }>>()
    .notNull()
    .default([]),
  costUsd: real("cost_usd").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

// ---------------------------------------------------------------------------
// 13. Notebook — capped and periodically summarized cross-run reasoning
// ---------------------------------------------------------------------------
export const notebookEntries = pgTable("notebook_entries", {
  id: serial("id").primaryKey(),
  runId: text("run_id"),
  entry: text("entry").notNull(),
  kind: text("kind").$type<"note" | "summary" | "wake_me">().notNull().default("note"),
  wakeAt: timestamp("wake_at", { withTimezone: true }),
  archived: boolean("archived").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 14. MessageLog — audit trail and per-person SMS rate limits
// ---------------------------------------------------------------------------
export const messageLogs = pgTable("message_logs", {
  id: serial("id").primaryKey(),
  personId: text("person_id")
    .notNull()
    .references(() => persons.id, { onDelete: "cascade" }),
  channel: text("channel").notNull().default("sms"),
  template: text("template").notNull(),
  bodyPreview: text("body_preview").notNull(),
  status: text("status").$type<"sent" | "rate_limited" | "failed">().notNull().default("sent"),
  sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 15. OTP Codes (for local dev & fallback SMS verification)
// ---------------------------------------------------------------------------
export const otpCodes = pgTable("otp_codes", {
  id: serial("id").primaryKey(),
  phone: text("phone").notNull(),
  codeHash: text("code_hash").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumed: boolean("consumed").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 16. Google Calendar OAuth Tokens (encrypted at rest; free/busy + invites)
// ---------------------------------------------------------------------------
export const googleCalendarTokens = pgTable("google_calendar_tokens", {
  personId: text("person_id")
    .primaryKey()
    .references(() => persons.id, { onDelete: "cascade" }),
  googleEmail: text("google_email").notNull(),
  accessTokenEnc: text("access_token_enc").notNull(),
  refreshTokenEnc: text("refresh_token_enc").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  scopes: text("scopes").notNull(),
  syncStatus: text("sync_status")
    .$type<"connected" | "revoked" | "error">()
    .notNull()
    .default("connected"),
  lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
