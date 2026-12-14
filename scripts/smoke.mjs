#!/usr/bin/env node
/* HTTP smoke matrix for Daypage. Cookie-jar via manual Set-Cookie capture. */
const BASE = process.env.BASE_URL || "http://127.0.0.1:4019";
let failures = 0;
let checks = 0;

function jar() { return new Map(); }
async function req(j, method, path, body, headers = {}) {
  const cookie = [...j.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
  });
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const sc of setCookies) {
    const [pair] = sc.split(";");
    const idx = pair.indexOf("=");
    if (idx > 0) {
      const name = pair.slice(0, idx).trim();
      const value = pair.slice(idx + 1).trim();
      if (value === "" || /expires=Thu, 01 Jan 1970/i.test(sc)) j.delete(name);
      else j.set(name, value);
    }
  }
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-json */ }
  return { status: res.status, json, text, headers: res.headers };
}

function check(name, cond, detail = "") {
  checks++;
  if (cond) console.log(`  ok  ${name}`);
  else { failures++; console.log(`  FAIL ${name} ${detail}`); }
}

function noLeak(name, bodyText) {
  check(`${name}: no secret leakage`, !/passwordHash|JWT_SECRET|MONGODB_URI|BEGIN .*PRIVATE KEY|at .*\(.*:\d+:\d+\)/.test(bodyText));
}

async function main() {
  console.log(`[smoke] BASE=${BASE}`);
  const anon = jar();

  // Health
  let r = await req(anon, "GET", "/api/health");
  check("health 200", r.status === 200 && r.json?.data?.status === "ok", `got ${r.status}`);

  // /me unauthenticated -> 200 {user:null}
  r = await req(anon, "GET", "/api/auth/me");
  check("me anon 200 user null", r.status === 200 && r.json?.data?.user === null, `got ${r.status} ${r.text.slice(0, 120)}`);

  // Unauthenticated mutation -> 401
  r = await req(anon, "GET", "/api/calendars");
  check("calendars anon 401", r.status === 401, `got ${r.status}`);

  // Register fresh user
  const stamp = Date.now();
  const email = `smoke${stamp}@daypage.example.test`;
  r = await req(anon, "POST", "/api/auth/register", { email, name: "Smoke Tester", password: "Smoke1234!" });
  check("register 201", r.status === 201, `got ${r.status} ${r.text.slice(0, 200)}`);
  noLeak("register", r.text);
  check("register sets httpOnly cookie", [...anon.keys()].includes("daypage_session"));

  // Duplicate register -> 409
  const dup = jar();
  r = await req(dup, "POST", "/api/auth/register", { email, name: "Smoke Tester", password: "Smoke1234!" });
  check("duplicate register 409", r.status === 409, `got ${r.status}`);

  // Weak password -> 400
  r = await req(dup, "POST", "/api/auth/register", { email: `weak${stamp}@daypage.example.test`, name: "W", password: "short" });
  check("weak password 400", r.status === 400, `got ${r.status}`);

  // Wrong password -> 401
  r = await req(dup, "POST", "/api/auth/login", { email, password: "WrongPass1!" });
  check("wrong password 401", r.status === 401, `got ${r.status}`);

  // Login demo user
  const demo = jar();
  r = await req(demo, "POST", "/api/auth/login", { email: "demo@daypage.example.test", password: "Demo1234!" });
  check("demo login 200", r.status === 200 && r.json?.data?.user?.email === "demo@daypage.example.test", `got ${r.status} ${r.text.slice(0, 160)}`);
  noLeak("login", r.text);

  // Tampered cookie -> /me user null, calendars 401
  const bad = jar();
  bad.set("daypage_session", "tampered.token.value");
  r = await req(bad, "GET", "/api/calendars");
  check("tampered cookie 401", r.status === 401, `got ${r.status}`);

  // Calendars list (seeded)
  r = await req(demo, "GET", "/api/calendars");
  check("calendars list 200", r.status === 200 && Array.isArray(r.json?.data?.calendars), `got ${r.status}`);
  const calendars = r.json?.data?.calendars ?? [];
  check("seeded calendars >= 3", calendars.length >= 3, `got ${calendars.length}`);
  const work = calendars.find((c) => c.name === "Work") || calendars[0];
  check("work calendar present", Boolean(work));

  // Create calendar
  r = await req(demo, "POST", "/api/calendars", { name: `Smoke Cal ${stamp}`, color: "#2f9e6e", description: "smoke" });
  check("create calendar 201", r.status === 201, `got ${r.status} ${r.text.slice(0, 160)}`);
  const smokeCal = r.json?.data?.calendar;
  check("create calendar returns id", Boolean(smokeCal?.id));

  // Create recurring event (drag-create payload shape)
  const now = new Date();
  const start = new Date(now); start.setHours(9, 0, 0, 0); start.setDate(start.getDate() + 1);
  const end = new Date(start); end.setHours(10, 0, 0, 0);
  r = await req(demo, "POST", "/api/events", {
    calendarId: smokeCal.id, title: "Smoke recurring standup", description: "smoke", location: "Room S",
    start: start.toISOString(), end: end.toISOString(), allDay: false,
    recurrence: { freq: "daily", interval: 1, until: null, count: 5 },
    reminders: [900], guests: [{ email: "sam@daypage.example.test", name: "Sam Okafor" }], showAs: "busy",
  });
  check("create recurring event 201", r.status === 201, `got ${r.status} ${r.text.slice(0, 200)}`);
  const smokeEvent = r.json?.data?.event;
  check("event has guest hydrated", smokeEvent?.guests?.[0]?.email === "sam@daypage.example.test" && Boolean(smokeEvent?.guests?.[0]?.userId));

  // Range expansion: 5 daily occurrences
  const from = new Date(start); from.setDate(from.getDate() - 1);
  const to = new Date(start); to.setDate(to.getDate() + 10);
  r = await req(demo, "GET", `/api/events?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&calendarIds=${smokeCal.id}`);
  const occs = r.json?.data?.events ?? [];
  const mine = occs.filter((o) => o.id === smokeEvent.id);
  check("range expansion yields 5 occurrences", r.status === 200 && mine.length === 5, `got ${r.status} count=${mine.length}`);
  check("occurrences flagged recurring", mine.every((o) => o.isRecurringInstance === true));

  // Range validation
  r = await req(demo, "GET", "/api/events?from=bad&to=bad");
  check("bad range 400", r.status === 400, `got ${r.status}`);

  // RSVP as Sam (guest)
  const sam = jar();
  r = await req(sam, "POST", "/api/auth/login", { email: "sam@daypage.example.test", password: "Demo1234!" });
  check("sam login 200", r.status === 200, `got ${r.status}`);
  r = await req(sam, "POST", `/api/events/${smokeEvent.id}/rsvp`, { status: "accepted" });
  check("rsvp accepted 200", r.status === 200 && r.json?.data?.event?.guests?.[0]?.rsvp === "accepted", `got ${r.status} ${r.text.slice(0, 160)}`);
  // Non-guest RSVP -> 403
  r = await req(demo, "POST", `/api/events/${smokeEvent.id}/rsvp`, { status: "accepted" });
  check("non-guest rsvp 403", r.status === 403, `got ${r.status}`);

  // Search (escaped)
  r = await req(demo, "GET", `/api/search?q=${encodeURIComponent("Smoke recurring")}`);
  check("search hit", r.status === 200 && (r.json?.data?.events ?? []).some((e) => e.id === smokeEvent.id), `got ${r.status}`);
  r = await req(demo, "GET", `/api/search?q=${encodeURIComponent(".*")}`);
  check("search regex-escaped (no wildcard dump)", r.status === 200 && (r.json?.data?.events ?? []).length === 0, `got ${r.status} n=${r.json?.data?.events?.length}`);
  r = await req(demo, "GET", "/api/search?q=a");
  check("search too short 400", r.status === 400, `got ${r.status}`);

  // Focus suggestions (drag-create data source)
  r = await req(demo, "GET", `/api/focus?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`);
  check("focus suggestions 200", r.status === 200 && Array.isArray(r.json?.data?.suggestions), `got ${r.status} ${r.text.slice(0, 160)}`);

  // Digest
  r = await req(demo, "GET", `/api/digest?week=${encodeURIComponent(now.toISOString())}`);
  check("digest 200 with summary", r.status === 200 && typeof r.json?.data?.digest?.summary === "string", `got ${r.status}`);

  // Notes: get-or-create + patch
  r = await req(demo, "GET", `/api/notes/${smokeEvent.id}`);
  check("note get-or-create 200", r.status === 200 && Boolean(r.json?.data?.note?.id), `got ${r.status} ${r.text.slice(0, 160)}`);
  r = await req(demo, "PATCH", `/api/notes/${smokeEvent.id}`, { title: "Smoke notes", body: "Agenda: verify drag-create." });
  check("note patch 200", r.status === 200 && r.json?.data?.note?.body?.includes("drag-create"), `got ${r.status}`);

  // Patch event + locked field rejection
  r = await req(demo, "PATCH", `/api/events/${smokeEvent.id}`, { title: "Smoke recurring standup (updated)" });
  check("patch event 200", r.status === 200 && r.json?.data?.event?.title.includes("updated"), `got ${r.status}`);
  r = await req(demo, "PATCH", `/api/events/${smokeEvent.id}`, { ownerId: "507f1f77bcf86cd799439011" });
  check("patch locked field 400", r.status === 400, `got ${r.status}`);

  // Viewer cannot create event on shared calendar (Priya is viewer on Work)
  const priya = jar();
  await req(priya, "POST", "/api/auth/login", { email: "priya@daypage.example.test", password: "Demo1234!" });
  r = await req(priya, "POST", "/api/events", {
    calendarId: work.id, title: "Priya should not create", start: start.toISOString(), end: end.toISOString(),
    allDay: false, recurrence: null, reminders: [], guests: [], showAs: "busy",
  });
  check("viewer create event 403", r.status === 403, `got ${r.status} ${r.text.slice(0, 160)}`);

  // Ownership hiding: fresh user cannot see demo's calendar events
  r = await req(anon, "GET", `/api/events?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}`);
  check("foreign range does not leak demo events", r.status === 200 && !(r.json?.data?.events ?? []).some((e) => e.id === smokeEvent.id), `got ${r.status}`);

  // Settings round-trip
  r = await req(demo, "GET", "/api/settings");
  check("settings get 200", r.status === 200 && Boolean(r.json?.data?.settings), `got ${r.status}`);
  r = await req(demo, "PATCH", "/api/settings", { weekStartsOn: 1 });
  check("settings patch 200", r.status === 200, `got ${r.status}`);

  // Share smoke calendar with Sam as editor, then Sam can create
  r = await req(demo, "POST", `/api/calendars/${smokeCal.id}/share`, { email: "sam@daypage.example.test", role: "editor" });
  check("share calendar 200", r.status === 200 && r.json?.data?.calendar?.members?.some((m) => m.email === "sam@daypage.example.test" && m.role === "editor"), `got ${r.status} ${r.text.slice(0, 160)}`);
  r = await req(sam, "POST", "/api/events", {
    calendarId: smokeCal.id, title: "Sam editor event", start: start.toISOString(), end: end.toISOString(),
    allDay: false, recurrence: null, reminders: [], guests: [], showAs: "busy",
  });
  check("editor creates event 201", r.status === 201, `got ${r.status} ${r.text.slice(0, 160)}`);
  const samEventId = r.json?.data?.event?.id;

  // Cleanup: delete events + calendar
  if (samEventId) { r = await req(sam, "DELETE", `/api/events/${samEventId}`); check("editor deletes own event", r.status === 200, `got ${r.status}`); }
  r = await req(demo, "DELETE", `/api/events/${smokeEvent.id}`);
  check("delete event 200", r.status === 200, `got ${r.status}`);
  r = await req(demo, "DELETE", `/api/calendars/${smokeCal.id}`);
  check("delete calendar 200", r.status === 200, `got ${r.status}`);
  r = await req(demo, "GET", "/api/calendars");
  check("calendar gone after delete", !(r.json?.data?.calendars ?? []).some((c) => c.id === smokeCal.id));

  // Logout then reuse -> 401 on private route
  r = await req(demo, "POST", "/api/auth/logout");
  check("logout 200", r.status === 200, `got ${r.status}`);
  r = await req(demo, "GET", "/api/calendars");
  check("post-logout calendars 401", r.status === 401, `got ${r.status}`);

  // Error envelope shape (fresh jar — anon jar holds the smoke user's session by now)
  r = await req(jar(), "GET", "/api/calendars");
  check("error envelope shape", r.json?.ok === false && typeof r.json?.error?.code === "string" && typeof r.json?.error?.message === "string");

  console.log(`[smoke] ${checks - failures}/${checks} passed`);
  if (failures > 0) { console.log(`[smoke] FAILED with ${failures} failure(s)`); process.exit(1); }
  console.log("[smoke] ALL PASS");
}

main().catch((err) => { console.error("[smoke] crashed", err); process.exit(1); });
