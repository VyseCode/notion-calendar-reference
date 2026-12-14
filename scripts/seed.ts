import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

// Load .env.local for standalone script runs (Next loads it automatically for the app).
for (const file of [".env.local", ".env"]) {
  const path = resolve(process.cwd(), file);
  if (!existsSync(path)) continue;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  break;
}

import mongoose from "mongoose";
import { connectDB, dbName } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { User } from "@/models/User";
import { Calendar } from "@/models/Calendar";
import { EventModel } from "@/models/Event";
import { NotePage } from "@/models/NotePage";
import { Settings } from "@/models/Settings";

const DEMO_PASSWORD = "Demo1234!";

function mulberry32(seed: number) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function at(dayOffset: number, hour: number, minute = 0): Date {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  d.setDate(d.getDate() + dayOffset);
  return d;
}

async function upsertUser(email: string, name: string, color: string, seedKey: string) {
  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const res = await User.updateOne(
    { seedKey },
    { $setOnInsert: { email, name, color, passwordHash, seedKey } },
    { upsert: true },
  );
  const doc = await User.findOne({ seedKey }).select("_id email name color").lean();
  if (!doc) throw new Error(`seed user failed: ${seedKey} (${res.upsertedCount})`);
  return doc;
}

async function main() {
  await connectDB();
  const name = dbName();
  if (!name.endsWith("_ref") || process.env.NODE_ENV === "production") {
    throw new Error(`Refusing to seed unexpected database: ${name}`);
  }
  console.log(`[seed] database=${name}`);

  const rand = mulberry32(42);

  // ---- Users ----
  const demo = await upsertUser("demo@daypage.example.test", "Maya Chen", "#2383e2", "user-demo");
  const sam = await upsertUser("sam@daypage.example.test", "Sam Okafor", "#2f9e6e", "user-sam");
  const priya = await upsertUser("priya@daypage.example.test", "Priya Nair", "#d6456b", "user-priya");
  const leo = await upsertUser("leo@daypage.example.test", "Leo Martins", "#d9930d", "user-leo");
  const ana = await upsertUser("ana@daypage.example.test", "Ana Ruiz", "#7b5ea7", "user-ana");
  const tom = await upsertUser("tom@daypage.example.test", "Tom Becker", "#0f8b8d", "user-tom");

  await Settings.updateOne({ seedKey: "settings-demo" }, { $setOnInsert: { userId: demo._id, seedKey: "settings-demo", weekStartsOn: 1, defaultView: "week", timeFormat: "24h", showWeekends: true } }, { upsert: true });
  await Settings.updateOne({ seedKey: "settings-sam" }, { $setOnInsert: { userId: sam._id, seedKey: "settings-sam", weekStartsOn: 1, defaultView: "week", timeFormat: "12h", showWeekends: true } }, { upsert: true });

  // ---- Calendars ----
  async function upsertCalendar(seedKey: string, ownerId: unknown, calName: string, color: string, description: string, members: { userId: unknown; email: string; role: string }[]) {
    await Calendar.updateOne(
      { seedKey },
      { $setOnInsert: { ownerId, name: calName, color, description, members, seedKey } },
      { upsert: true },
    );
    const doc = await Calendar.findOne({ seedKey }).select("_id").lean();
    if (!doc) throw new Error(`seed calendar failed: ${seedKey}`);
    return doc;
  }

  const work = await upsertCalendar("cal-work", demo._id, "Work", "#2383e2", "Product team meetings and reviews.", [
    { userId: sam._id, email: sam.email, role: "editor" },
    { userId: priya._id, email: priya.email, role: "viewer" },
  ]);
  const personal = await upsertCalendar("cal-personal", demo._id, "Personal", "#2f9e6e", "Life admin, family, and downtime.", []);
  const studio = await upsertCalendar("cal-studio", demo._id, "Studio", "#d6456b", "Design critiques and portfolio reviews.", [
    { userId: leo._id, email: leo.email, role: "editor" },
    { userId: ana._id, email: ana.email, role: "viewer" },
  ]);
  // Sam's own calendar (shared back to demo as viewer) so demo sees a shared calendar too.
  await upsertCalendar("cal-sam-team", sam._id, "Team Syncs", "#7b5ea7", "Sam's team rituals — shared with Maya as viewer.", [
    { userId: demo._id, email: demo.email, role: "viewer" },
  ]);

  // ---- Events ----
  interface SeedEvent {
    seedKey: string;
    calendarId: unknown;
    ownerId: unknown;
    title: string;
    description?: string;
    location?: string;
    start: Date;
    end: Date;
    allDay?: boolean;
    recurrence?: { freq: string; interval: number; until: Date | null; count: number | null } | null;
    reminders?: number[];
    guests?: { userId: unknown; email: string; name: string; rsvp: string }[];
    showAs?: string;
  }

  const g = (u: { _id: unknown; email: string; name: string }, rsvp = "pending") => ({ userId: u._id, email: u.email, name: u.name, rsvp });

  const events: SeedEvent[] = [
    // Recurring series
    { seedKey: "ev-standup", calendarId: work._id, ownerId: demo._id, title: "Daily standup", description: "Yesterday / today / blockers. Keep it to 15 minutes.", location: "Meet — team room", start: at(-14, 9, 30), end: at(-14, 9, 45), recurrence: { freq: "daily", interval: 1, until: at(16, 23, 59), count: null }, reminders: [300], guests: [g(sam, "accepted"), g(priya, "accepted")] },
    { seedKey: "ev-weekly-review", calendarId: work._id, ownerId: demo._id, title: "Weekly product review", description: "Roadmap check-in: shipped, in flight, next bets.", location: "Room 4B", start: at(-9, 14, 0), end: at(-9, 15, 0), recurrence: { freq: "weekly", interval: 1, until: at(21, 23, 59), count: null }, reminders: [900], guests: [g(sam, "accepted"), g(priya, "maybe"), g(tom, "pending")] },
    { seedKey: "ev-monthly-planning", calendarId: work._id, ownerId: demo._id, title: "Monthly planning", description: "Set goals for next month and review last month's outcomes.", location: "Room 4B", start: at(-20, 10, 0), end: at(-20, 12, 0), recurrence: { freq: "monthly", interval: 1, until: null, count: 6 }, reminders: [86400], guests: [g(sam, "accepted")] },
    { seedKey: "ev-yoga", calendarId: personal._id, ownerId: demo._id, title: "Yoga class", description: "Vinyasa flow. Bring a mat.", location: "Sunrise Studio", start: at(-12, 7, 0), end: at(-12, 8, 0), recurrence: { freq: "weekly", interval: 1, until: at(30, 23, 59), count: null }, reminders: [3600] },
    { seedKey: "ev-design-crit", calendarId: studio._id, ownerId: demo._id, title: "Design critique", description: "Bring two screens max. Focus on hierarchy and empty states.", location: "Studio — north table", start: at(-8, 16, 0), end: at(-8, 17, 0), recurrence: { freq: "weekly", interval: 1, until: at(22, 23, 59), count: null }, reminders: [900], guests: [g(leo, "accepted"), g(ana, "accepted")] },

    // Work one-offs spread across the current month
    { seedKey: "ev-sprint-plan", calendarId: work._id, ownerId: demo._id, title: "Sprint planning", description: "Estimate the next two weeks. Bring capacity notes.", location: "Room 4B", start: at(-6, 10, 0), end: at(-6, 12, 0), reminders: [86400, 900], guests: [g(sam, "accepted"), g(priya, "accepted"), g(tom, "maybe")] },
    { seedKey: "ev-1on1-sam", calendarId: work._id, ownerId: demo._id, title: "1:1 with Sam", description: "Career growth + current project risks.", location: "Café Lumen", start: at(-5, 11, 0), end: at(-5, 11, 30), reminders: [900], guests: [g(sam, "accepted")] },
    { seedKey: "ev-roadmap", calendarId: work._id, ownerId: demo._id, title: "Roadmap review with leadership", description: "Q3 bets and resourcing asks.", location: "Boardroom", start: at(-3, 15, 0), end: at(-3, 16, 30), reminders: [3600], guests: [g(sam, "accepted"), g(tom, "declined")] },
    { seedKey: "ev-write-spec", calendarId: work._id, ownerId: demo._id, title: "Write launch spec", description: "Draft the Daypage launch announcement post. Outline first, then fill sections.", location: "", start: at(-2, 9, 0), end: at(-2, 11, 0), reminders: [300], showAs: "busy" },
    { seedKey: "ev-interview", calendarId: work._id, ownerId: demo._id, title: "Interview loop — panel debrief", description: "Debrief after the morning loops. Bring scorecards.", location: "Room 2A", start: at(-1, 13, 0), end: at(-1, 14, 0), reminders: [900], guests: [g(priya, "accepted"), g(tom, "pending")] },
    { seedKey: "ev-budget", calendarId: work._id, ownerId: demo._id, title: "Budget review", description: "Vendor spend vs plan for the quarter.", location: "Finance corner", start: at(1, 10, 0), end: at(1, 11, 0), reminders: [86400], guests: [g(sam, "maybe")] },
    { seedKey: "ev-demo-day", calendarId: work._id, ownerId: demo._id, title: "Demo day rehearsal", description: "Run the full demo twice. Time the transitions.", location: "Main hall", start: at(2, 14, 0), end: at(2, 16, 0), reminders: [3600], guests: [g(sam, "accepted"), g(leo, "accepted"), g(ana, "pending")] },
    { seedKey: "ev-retro", calendarId: work._id, ownerId: demo._id, title: "Sprint retrospective", description: "What helped, what hurt, one experiment for next sprint.", location: "Room 4B", start: at(4, 15, 0), end: at(4, 16, 0), reminders: [900], guests: [g(sam, "accepted"), g(priya, "accepted")] },
    { seedKey: "ev-focus-deep", calendarId: work._id, ownerId: demo._id, title: "Focus: deep work block", description: "No meetings. Ship the onboarding flow prototype.", location: "", start: at(0, 9, 0), end: at(0, 12, 0), reminders: [], showAs: "busy" },
    { seedKey: "ev-review-prs", calendarId: work._id, ownerId: demo._id, title: "Review pull requests", description: "Clear the queue before the freeze.", location: "", start: at(3, 16, 0), end: at(3, 17, 30), reminders: [300] },
    { seedKey: "ev-client-call", calendarId: work._id, ownerId: demo._id, title: "Client call — Northwind", description: "Renewal terms and success metrics.", location: "Video call", start: at(6, 11, 0), end: at(6, 11, 45), reminders: [900], guests: [g(tom, "pending")] },
    { seedKey: "ev-plan-quarter", calendarId: work._id, ownerId: demo._id, title: "Plan next quarter strategy", description: "Draft the strategy outline: three bets, owners, milestones.", location: "", start: at(8, 9, 30), end: at(8, 11, 30), reminders: [86400] },
    { seedKey: "ev-allhands", calendarId: work._id, ownerId: demo._id, title: "All-hands", description: "Company update + Q&A.", location: "Main hall", start: at(9, 12, 0), end: at(9, 13, 0), reminders: [3600], guests: [g(sam, "accepted"), g(priya, "accepted"), g(leo, "accepted"), g(ana, "accepted"), g(tom, "accepted")] },
    { seedKey: "ev-prepare-talk", calendarId: work._id, ownerId: demo._id, title: "Prepare conference talk", description: "Rehearse the calendar-design talk. Record and review.", location: "Studio", start: at(11, 13, 0), end: at(11, 15, 0), reminders: [86400] },
    { seedKey: "ev-vendor", calendarId: work._id, ownerId: demo._id, title: "Vendor evaluation", description: "Compare two scheduling vendors against our checklist.", location: "Room 2A", start: at(13, 10, 0), end: at(13, 11, 0), reminders: [900], guests: [g(priya, "maybe")] },

    // Personal
    { seedKey: "ev-dentist", calendarId: personal._id, ownerId: demo._id, title: "Dentist appointment", description: "Cleaning + checkup.", location: "BrightSmile Clinic", start: at(-4, 8, 30), end: at(-4, 9, 30), reminders: [86400] },
    { seedKey: "ev-bookclub", calendarId: personal._id, ownerId: demo._id, title: "Book club", description: "Discussing chapters 8–12. Bring notes on the ending.", location: "Ana's place", start: at(-7, 19, 0), end: at(-7, 20, 30), reminders: [3600], guests: [g(ana, "accepted")] },
    { seedKey: "ev-train", calendarId: personal._id, ownerId: demo._id, title: "Train to the coast", description: "Weekend trip. Seat 14A. Pack light.", location: "Central Station", start: at(5, 8, 0), end: at(5, 10, 30), reminders: [86400] },
    { seedKey: "ev-dinner", calendarId: personal._id, ownerId: demo._id, title: "Dinner with Sam and Priya", description: "Reservation under Maya. Try the tasting menu.", location: "Osteria Verde", start: at(7, 19, 30), end: at(7, 21, 30), reminders: [3600], guests: [g(sam, "accepted"), g(priya, "accepted")] },
    { seedKey: "ev-study", calendarId: personal._id, ownerId: demo._id, title: "Study: statistics refresher", description: "Work through problem set 4.", location: "Library", start: at(1, 18, 0), end: at(1, 19, 30), reminders: [300] },
    { seedKey: "ev-free-afternoon", calendarId: personal._id, ownerId: demo._id, title: "Free afternoon (hold)", description: "Tentative hold — show as free so focus suggestions can use the time.", location: "", start: at(2, 14, 0), end: at(2, 17, 0), reminders: [], showAs: "free" },

    // All-day + multi-day
    { seedKey: "ev-birthday", calendarId: personal._id, ownerId: demo._id, title: "Mom's birthday", description: "Call in the morning. Flowers ordered.", location: "", start: at(-10, 0, 0), end: at(-9, 0, 0), allDay: true, reminders: [86400] },
    { seedKey: "ev-conference", calendarId: work._id, ownerId: demo._id, title: "Design systems conference", description: "Three-day conference. Talk is on day two.", location: "Convention Center", start: at(10, 0, 0), end: at(13, 0, 0), allDay: true, reminders: [86400], guests: [g(leo, "accepted")] },
    { seedKey: "ev-holiday", calendarId: personal._id, ownerId: demo._id, title: "Public holiday — office closed", description: "No meetings. Recharge.", location: "", start: at(12, 0, 0), end: at(13, 0, 0), allDay: true, reminders: [] },
    { seedKey: "ev-trip", calendarId: personal._id, ownerId: demo._id, title: "Coast trip", description: "Long weekend. Booked cottage near the lighthouse.", location: "Harbor Town", start: at(5, 0, 0), end: at(8, 0, 0), allDay: true, reminders: [86400], guests: [g(ana, "accepted")] },

    // Studio
    { seedKey: "ev-portfolio", calendarId: studio._id, ownerId: demo._id, title: "Portfolio review", description: "Pick six projects for the new portfolio page.", location: "Studio", start: at(-2, 15, 0), end: at(-2, 16, 30), reminders: [900], guests: [g(leo, "accepted"), g(ana, "maybe")] },
    { seedKey: "ev-design-research", calendarId: studio._id, ownerId: demo._id, title: "Design research synthesis", description: "Turn interview notes into themes and quotes.", location: "", start: at(3, 10, 0), end: at(3, 12, 0), reminders: [3600] },
    { seedKey: "ev-brand", calendarId: studio._id, ownerId: demo._id, title: "Brand refresh kickoff", description: "Scope, timeline, and who owns what.", location: "Studio — north table", start: at(6, 15, 0), end: at(6, 16, 0), reminders: [86400], guests: [g(ana, "accepted"), g(leo, "pending")] },
    { seedKey: "ev-write-case", calendarId: studio._id, ownerId: demo._id, title: "Write case study draft", description: "Structure: problem, process, outcome. Draft the process section.", location: "", start: at(9, 9, 0), end: at(9, 11, 0), reminders: [300] },
  ];

  // A few extra generated one-offs for density (deterministic via seeded PRNG).
  const extraTitles = ["Team lunch", "Design review", "Customer interview", "Planning sync", "Code review session", "Marketing sync", "Ops check-in", "User testing debrief"];
  const extraCals = [work._id, studio._id, personal._id];
  for (let i = 0; i < 8; i++) {
    const dayOffset = Math.floor(rand() * 25) - 12;
    const hour = 9 + Math.floor(rand() * 8);
    const start = at(dayOffset, hour, rand() > 0.5 ? 30 : 0);
    const end = new Date(start.getTime() + (rand() > 0.5 ? 60 : 30) * 60000);
    events.push({
      seedKey: `ev-extra-${i}`,
      calendarId: extraCals[i % extraCals.length],
      ownerId: demo._id,
      title: extraTitles[i],
      description: "Seeded filler event to make the month feel lived-in.",
      location: i % 2 === 0 ? "Room 4B" : "",
      start,
      end,
      reminders: [900],
    });
  }

  const eventIdByKey = new Map<string, unknown>();
  for (const ev of events) {
    await EventModel.updateOne(
      { seedKey: ev.seedKey },
      {
        $setOnInsert: {
          calendarId: ev.calendarId,
          ownerId: ev.ownerId,
          title: ev.title,
          description: ev.description ?? "",
          location: ev.location ?? "",
          start: ev.start,
          end: ev.end,
          allDay: ev.allDay ?? false,
          recurrence: ev.recurrence ?? null,
          reminders: ev.reminders ?? [],
          guests: ev.guests ?? [],
          showAs: ev.showAs ?? "busy",
          seedKey: ev.seedKey,
        },
      },
      { upsert: true },
    );
    const doc = await EventModel.findOne({ seedKey: ev.seedKey }).select("_id").lean();
    if (doc) eventIdByKey.set(ev.seedKey, doc._id);
  }

  // ---- Meeting notes for a few events ----
  const notes: { seedKey: string; eventKey: string; title: string; body: string }[] = [
    { seedKey: "note-weekly-review", eventKey: "ev-weekly-review", title: "Weekly product review — notes", body: "Decisions:\n- Ship onboarding v2 behind flag next Tuesday.\n- Sam owns the empty-state pass.\n\nAction items:\n- Priya: share research synthesis by Friday.\n- Maya: draft launch spec outline." },
    { seedKey: "note-sprint-plan", eventKey: "ev-sprint-plan", title: "Sprint planning — notes", body: "Capacity: 6 dev-days after on-call.\n\nCommitted:\n- Onboarding flow (3d)\n- Calendar drag-create (2d)\n- Bug bash Friday afternoon." },
    { seedKey: "note-design-crit", eventKey: "ev-design-crit", title: "Design critique — notes", body: "Feedback:\n- Hierarchy on the week header is strong.\n- Month chips need more contrast at small sizes.\n- Try 3 chips max, then '+n more'." },
    { seedKey: "note-retro", eventKey: "ev-retro", title: "Sprint retrospective — notes", body: "Went well: demo rehearsals caught two broken flows.\n\nExperiment next sprint: no-meeting Wednesdays before noon." },
  ];
  for (const n of notes) {
    const eventId = eventIdByKey.get(n.eventKey);
    if (!eventId) continue;
    await NotePage.updateOne(
      { seedKey: n.seedKey },
      { $setOnInsert: { eventId, ownerId: demo._id, title: n.title, body: n.body, seedKey: n.seedKey } },
      { upsert: true },
    );
    const noteDoc = await NotePage.findOne({ seedKey: n.seedKey }).select("_id").lean();
    if (noteDoc) {
      await EventModel.updateOne({ _id: eventId }, { $set: { notePageId: noteDoc._id } });
    }
  }

  // ---- Counts ----
  const [users, calendars, evCount, noteCount, settingsCount] = await Promise.all([
    User.countDocuments({}),
    Calendar.countDocuments({}),
    EventModel.countDocuments({}),
    NotePage.countDocuments({}),
    Settings.countDocuments({}),
  ]);
  console.log("[seed] counts:", JSON.stringify({ users, calendars, events: evCount, notes: noteCount, settings: settingsCount }));
  console.log("[seed] demo accounts (password Demo1234!):");
  console.log("  demo@daypage.example.test  (Maya Chen — owner of Work/Personal/Studio)");
  console.log("  sam@daypage.example.test   (Sam Okafor — editor on Work)");
  console.log("  priya@daypage.example.test (Priya Nair — viewer on Work)");
  console.log("  leo@daypage.example.test   (Leo Martins — editor on Studio)");
  console.log("  ana@daypage.example.test   (Ana Ruiz — viewer on Studio)");
  console.log("  tom@daypage.example.test   (Tom Becker — guest/collaborator)");

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error("[seed] failed", err);
  try { await mongoose.disconnect(); } catch { /* ignore */ }
  process.exit(1);
});
