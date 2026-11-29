/**
 * Idempotent seed script:
 * 1. Seeds the 10 Herald Square cafes
 * 2. Seeds a 10-person cross-disciplinary demo roster with approved profiles,
 *    shareable + matching_only fields, and recurring NY availability windows.
 *
 * Run: pnpm db:seed
 */
import { getDb, schema } from "./index";
import { HERALD_SQUARE_CAFES } from "./cafes.seed";
import type { ProfileField } from "../lib/domain";

interface DemoPersonSeed {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  team: string;
  seniority: "junior" | "mid" | "senior" | "exec";
  bio: string;
  tags: string[];
  fields: ProfileField[];
  rules: Array<{ weekday: number; startLocal: string; endLocal: string }>;
}

const DEMO_ROSTER: DemoPersonSeed[] = [
  {
    id: "p_001",
    name: "Maya Lin",
    email: "maya@company.local",
    phone: "+12125550101",
    role: "Product Manager",
    team: "Product",
    seniority: "mid",
    bio: "Obsessed with usage-based pricing models and urban transit maps. Spent three years running a tiny specialty coffee cart in Brooklyn before tech.",
    tags: ["pricing", "product", "transit", "coffee"],
    fields: [
      { key: "obsession", value: "Designing usage-based pricing that feels fair rather than punitive", visibility: "shareable" },
      { key: "teachable", value: "How to run a 20-minute customer willingness-to-pay interview", visibility: "shareable" },
      { key: "ask", value: "Someone who has modeled dynamic demand or yield curves outside SaaS", visibility: "shareable" },
      { key: "past_lives", value: "Ran an espresso cart at Smorgasburg; studied urban planning", visibility: "shareable" },
      { key: "wish_asked", value: "What pricing mistake taught you the most about human psychology?", visibility: "shareable" },
      { key: "private_note", value: "Trying to build confidence presenting pricing tradeoffs to execs", visibility: "matching_only" },
    ],
    rules: [
      { weekday: 2, startLocal: "10:00", endLocal: "12:00" },
      { weekday: 4, startLocal: "14:00", endLocal: "16:30" },
    ],
  },
  {
    id: "p_002",
    name: "Raj Patel",
    email: "raj@company.local",
    phone: "+12125550102",
    role: "Staff Data Scientist",
    team: "Data",
    seniority: "senior",
    bio: "Five years in airline revenue management before joining here. Weekend sourdough tinkerer and amateur cartographer.",
    tags: ["revenue-management", "forecasting", "sourdough", "maps"],
    fields: [
      { key: "obsession", value: "Why simple heuristics beat complex ML models in sparse markets", visibility: "shareable" },
      { key: "teachable", value: "Airline revenue management and dynamic seat-bucket pricing in 20 minutes", visibility: "shareable" },
      { key: "ask", value: "Better ways to tell visual stories with uncertain forecasts", visibility: "shareable" },
      { key: "past_lives", value: "Airline yield management in Chicago; draws hand-inked neighborhood maps", visibility: "shareable" },
      { key: "wish_asked", value: "Where does math stop helping and judgment have to take over?", visibility: "shareable" },
      { key: "private_note", value: "Burnt out on pure infra tickets; wants more product-facing impact", visibility: "matching_only" },
    ],
    rules: [
      { weekday: 2, startLocal: "10:30", endLocal: "12:00" },
      { weekday: 4, startLocal: "14:30", endLocal: "16:00" },
    ],
  },
  {
    id: "p_003",
    name: "Elena Rostova",
    email: "elena@company.local",
    phone: "+12125550103",
    role: "VP of Operations",
    team: "Operations",
    seniority: "exec",
    bio: "Builds calm logistics out of messy supply chains. Former classical cellist who still plays chamber music on Sundays.",
    tags: ["operations", "systems", "cello", "leadership"],
    fields: [
      { key: "obsession", value: "How small internal tools quietly eliminate 10 hours/week of team friction", visibility: "shareable" },
      { key: "teachable", value: "Spotting the single true bottleneck in a multi-team workflow", visibility: "shareable" },
      { key: "ask", value: "Hands-on walkthrough of modern local-first SQL/DuckDB workflows for ops analysts", visibility: "shareable" },
      { key: "past_lives", value: "Conservatory-trained cellist; ran warehouse ops in Rotterdam", visibility: "shareable" },
      { key: "wish_asked", value: "What ensemble habit from chamber music still shapes how you lead?", visibility: "shareable" },
    ],
    rules: [
      { weekday: 3, startLocal: "15:00", endLocal: "16:00" }, // scarce availability!
    ],
  },
  {
    id: "p_004",
    name: "Devon Brooks",
    email: "devon@company.local",
    phone: "+12125550104",
    role: "Junior Analytics Engineer",
    team: "Engineering",
    seniority: "junior",
    bio: "New grad obsessed with DuckDB, Parquet, and making slow spreadsheets run in milliseconds. Plays jazz bass in Prospect Park.",
    tags: ["duckdb", "analytics", "jazz", "music"],
    fields: [
      { key: "obsession", value: "Replacing 40-minute BI pipelines with local DuckDB notebooks", visibility: "shareable" },
      { key: "teachable", value: "Zero-to-productive DuckDB + SQL on messy CSVs in 20 minutes", visibility: "shareable" },
      { key: "ask", value: "Understanding how non-engineering teams actually make decisions from dashboards", visibility: "shareable" },
      { key: "past_lives", value: "College radio jazz DJ and upright bass player", visibility: "shareable" },
      { key: "wish_asked", value: "What makes a data tool feel effortless instead of intimidating?", visibility: "shareable" },
      { key: "private_note", value: "Sometimes nervous speaking up with senior execs", visibility: "matching_only" },
    ],
    rules: [
      { weekday: 1, startLocal: "11:00", endLocal: "13:00" },
      { weekday: 3, startLocal: "14:00", endLocal: "17:00" },
      { weekday: 5, startLocal: "10:00", endLocal: "12:00" },
    ],
  },
  {
    id: "p_005",
    name: "Priya Nair",
    email: "priya@company.local",
    phone: "+12125550105",
    role: "Staff Design Systems Designer",
    team: "Design",
    seniority: "senior",
    bio: "Thinks about typography, information density, and visual storytelling. Collects 1970s Japanese transit posters.",
    tags: ["design", "data-viz", "typography", "posters"],
    fields: [
      { key: "obsession", value: "Showing uncertainty in charts without overwhelming readers", visibility: "shareable" },
      { key: "teachable", value: "Three layout rules that make complex data instantly legible", visibility: "shareable" },
      { key: "ask", value: "Real examples of messy statistical models that need better UI affordances", visibility: "shareable" },
      { key: "past_lives", value: "Book designer for an independent architecture press", visibility: "shareable" },
      { key: "wish_asked", value: "What printed object do you wish software felt more like?", visibility: "shareable" },
    ],
    rules: [
      { weekday: 2, startLocal: "14:00", endLocal: "16:00" },
      { weekday: 4, startLocal: "14:00", endLocal: "16:00" },
    ],
  },
  {
    id: "p_006",
    name: "Samira Haddad",
    email: "samira@company.local",
    phone: "+12125550106",
    role: "Enterprise Account Executive",
    team: "Sales",
    seniority: "senior",
    bio: "Former investigative journalist turned enterprise seller. Loves high-stakes negotiation and tiny diners in Queens.",
    tags: ["sales", "journalism", "negotiation", "food"],
    fields: [
      { key: "obsession", value: "Turning procurement friction into genuine buyer partnerships", visibility: "shareable" },
      { key: "teachable", value: "How to ask the second follow-up question that reveals what someone really wants", visibility: "shareable" },
      { key: "ask", value: "Understanding our technical architecture well enough to explain tradeoffs without hand-waving", visibility: "shareable" },
      { key: "past_lives", value: "Local investigative reporter covering city housing policy", visibility: "shareable" },
      { key: "wish_asked", value: "What story did you never get to publish that still sticks with you?", visibility: "shareable" },
    ],
    rules: [
      { weekday: 1, startLocal: "15:00", endLocal: "17:00" },
      { weekday: 3, startLocal: "10:00", endLocal: "12:00" },
      { weekday: 5, startLocal: "13:00", endLocal: "15:00" },
    ],
  },
];

async function seed() {
  const db = getDb();

  console.log("Seeding Herald Square cafes...");
  for (const cafe of HERALD_SQUARE_CAFES) {
    await db
      .insert(schema.cafes)
      .values({ ...cafe, active: true })
      .onConflictDoUpdate({
        target: schema.cafes.id,
        set: {
          name: cafe.name,
          address: cafe.address,
          crossStreet: cafe.crossStreet,
          mapsUrl: cafe.mapsUrl,
          active: true,
        },
      });
  }

  console.log("Seeding demo roster...");
  for (const p of DEMO_ROSTER) {
    await db
      .insert(schema.persons)
      .values({
        id: p.id,
        name: p.name,
        email: p.email,
        phone: p.phone,
        role: p.role,
        team: p.team,
        seniority: p.seniority,
        tz: "America/New_York",
        status: "active",
        optedIn: true,
      })
      .onConflictDoNothing();

    const existingProfiles = await db.query.profiles.findMany({
      where: (tbl, { eq }) => eq(tbl.personId, p.id),
    });

    if (existingProfiles.length === 0) {
      await db.insert(schema.profiles).values({
        personId: p.id,
        version: 1,
        fields: p.fields,
        bio: p.bio,
        tags: p.tags,
        approvedAt: new Date(),
      });
    }

    const existingRules = await db.query.availabilityRules.findMany({
      where: (tbl, { eq }) => eq(tbl.personId, p.id),
    });

    if (existingRules.length === 0) {
      for (const r of p.rules) {
        await db.insert(schema.availabilityRules).values({
          personId: p.id,
          weekday: r.weekday,
          startLocal: r.startLocal,
          endLocal: r.endLocal,
        });
      }
    }
  }

  console.log("Seed complete: 10 cafes + 6 demo participants.");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
