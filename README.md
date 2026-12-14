# Daypage — Notion Calendar–inspired reference clone

**Daypage** is an independent reference implementation inspired by Notion Calendar, built for learning. It is **not affiliated with or endorsed by Notion**. The brand, logo mark, people, and all data are fictional; no real logos, assets, or artwork are used.

A clean, minimal light-theme calendar: left mini-month + calendar list, week grid with time slots and drag-to-create, right day-detail panel — plus focus-time suggestions, meeting notes, and a weekly review digest.

## Features

### Core calendar
- Auth: register / login / logout with bcryptjs password hashing and a `jose` JWT in an httpOnly cookie; `GET /api/auth/me` returns `{user:null}` (200) when signed out.
- Calendars: create / rename / recolor / delete (events cascade), 7-color palette, visibility checkboxes in the rail.
- Events: create / edit / delete with title, description, location, timed / all-day / multi-day, busy/free, reminders (0s–7d, up to 5).
- Recurrence: daily / weekly / monthly with interval, `until`, or `count`; expanded server-side per requested range (bounded at 366 instances).
- Guests + RSVP: invite by email (hydrated to Daypage users when present), guests RSVP accepted / maybe / declined; non-guests get 403.
- Views: Week (hour grid 00–24, all-day row, now-line), Month (chips with "+n more"), Day, Schedule (agenda grouped by day). Prev/next/Today, mini-month navigation, view switcher.
- Search: title/description/location with regex-escaped queries (min 2 chars, max 50 results).
- Settings: display name, week start (Mon/Sun), default view, 12h/24h time format, show weekends.
- Keyboard: `T` today, `←`/`→` navigate, `N` new event, `/` search, `Esc` closes layers.

### Creative enhancements
1. **Drag-to-create on the grid** — drag across empty time slots in Week/Day view; the editor opens prefilled with that range. (Clicking a slot also works.)
2. **Focus-time auto-suggestions** — scans working hours (08:00–20:00) for free gaps ≥60m (busy events block; free/all-day don't) and pairs them with task-like events ("write", "review", "plan", "prepare"…). One click creates a real "Focus: …" event.
3. **Meeting notes linked pages** — every event has a simulated note page (title + body) editable from the day panel; seeded notes on key meetings.
4. **Weekly review digest** — meeting hours, focus hours, busiest day, per-calendar breakdown, RSVP counts, and a copyable one-paragraph summary.
5. **Calendar sharing roles** — owners share calendars as **viewer** or **editor** by email; enforced server-side (viewers get 403 on writes, strangers get ownership-hiding 404s).

## Scalability notes
- Modular monolith: thin routes → services (business logic + authorization) → repositories/models. UI never touches Mongo.
- Indexes match real queries: `{calendarId, start}`, `{ownerId, start}`, text index for search, `{ownerId, createdAt, _id}` feeds.
- Lean projections everywhere, batched guest hydration (one `$in` query), server-clamped limits, cursor helpers, bounded recurrence expansion (≤366) and range fetch (≤500 candidates → ≤1000 occurrences).
- Stateless JWT sessions; central `{ok, data}` / `{error:{code,message}}` envelope; ownership-hiding 404s; `lib/events.ts#publish()` seam for future realtime fan-out.
- For production: swap the simulated adapters (email invites, reminders delivery, realtime) behind the same service interfaces, add rate limiting, and move to Atlas with the same connection module.

## Setup
Prerequisites: Node 20+, local MongoDB on `127.0.0.1:27017`.

```bash
npm install
cp .env.example .env.local   # then set a real JWT_SECRET (≥32 chars)
npm run seed                 # idempotent — safe to run twice
npm run dev                  # http://127.0.0.1:4019
# or production:
npm run build && npm run start
```

## Environment

| Variable | Required | Example | Purpose |
|---|---|---|---|
| `MONGODB_URI` | yes | `mongodb://127.0.0.1:27017/notioncal_ref` | Mongo connection string (own `_ref` database) |
| `JWT_SECRET` | yes | ≥32 random chars | Signs session JWTs |
| `PORT` | no (default 4019) | `4019` | Assigned port for this clone |

## Demo accounts

All seeded accounts share password **`Demo1234!`** (bcrypt-hashed in DB).

| Email | Role | Try first |
|---|---|---|
| `demo@daypage.example.test` | Maya Chen — owner of Work / Personal / Studio | Drag on the week grid to create an event; open the Focus tab |
| `sam@daypage.example.test` | Editor on Work | Edit a Work event; RSVP to "Smoke recurring standup" invites |
| `priya@daypage.example.test` | Viewer on Work | Try creating an event on Work — correctly blocked (403) |
| `leo@daypage.example.test` | Editor on Studio | Open Design critique notes |
| `ana@daypage.example.test` | Viewer on Studio | Browse the Studio calendar read-only |
| `tom@daypage.example.test` | Collaborator / guest | RSVP to events you're invited to |

Seeded world: **6 users, 4 calendars, 42 events** (incl. 5 recurring series, all-day and multi-day events, a free "hold"), **4 meeting-note pages**, 2 settings rows. Re-running `npm run seed` is a no-op (seedKey upserts).

## Checks

```bash
npm run lint
npm run typecheck
npm test          # 38 unit tests (schemas, recurrence, focus, digest, permissions, pagination)
npm run build
npm run seed      # twice — counts must be identical
npm run smoke     # 47 HTTP checks against a running prod server (BASE_URL=http://127.0.0.1:4019)
```

## API

| Method | Path | Auth | Summary |
|---|---|---|---|
| GET | `/api/health` | no | `{status:"ok"}` + DB ping |
| POST | `/api/auth/register` | no | Create account, sets cookie (201) |
| POST | `/api/auth/login` | no | Login, sets httpOnly cookie |
| POST | `/api/auth/logout` | cookie | Clears session |
| GET | `/api/auth/me` | optional | `{user}` or `{user:null}` (always 200) |
| GET/POST | `/api/calendars` | yes | List mine + shared / create |
| PATCH/DELETE | `/api/calendars/:id` | editor/owner | Rename/recolor / delete (owner) |
| POST/DELETE | `/api/calendars/:id/share` | owner | Share viewer/editor / unshare |
| GET | `/api/events?from&to&calendarIds` | yes | Occurrences in range (recurrence expanded) |
| POST | `/api/events` | editor | Create event (201) |
| PATCH/DELETE | `/api/events/:id` | editor | Update / delete |
| POST | `/api/events/:id/rsvp` | guest | `{status}` accepted/maybe/declined/pending |
| GET | `/api/search?q&limit` | yes | Escaped search over title/description/location |
| GET/PATCH | `/api/settings` | yes | Calendar preferences + display name |
| GET/PATCH | `/api/notes/:eventId` | visible | Get-or-create / update linked note page |
| GET | `/api/focus?from&to` | yes | Focus-time block suggestions |
| GET | `/api/digest?week` | yes | Weekly review digest |

Errors: `400` validation · `401` unauthenticated · `403` visible-but-forbidden · `404` not found **or hidden by ownership** · `409` duplicate · `503` DB unavailable. Body: `{ok:false, error:{code,message,details?}}`.

## Simulation boundary
Real: auth, authorization (owner/editor/viewer/guest), CRUD, recurrence expansion, search, focus/digest computation, settings. Simulated (behind service seams, labeled in UI): email invites (guests are matched by email to seeded users; no mail is sent), reminder delivery (stored and shown, never fired), meeting-note "pages" (local documents, not a full page editor), calendar sharing (in-app roles only, no external invites), realtime (mutations publish event-shaped payloads to a logged no-op seam; the client refetches on change).

## Known limitations
- No realtime push — the UI refetches after mutations; open tabs don't live-update.
- Recurrence is simulated expansion (no per-occurrence exceptions/edits; editing a series edits the series).
- Reminders are stored/displayed only — no notifications are delivered.
- Timezones: times are stored as instants and rendered in the browser's local timezone; no per-calendar timezone setting.
- All-day multi-day events use an exclusive end date internally.
- No drag-to-reschedule of existing events (drag creates new ones); no attachments or video links.
