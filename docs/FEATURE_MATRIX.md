# Daypage — Feature Matrix

Brand: **Daypage** (fictional). Inspired by Notion Calendar's clean minimal light UI.
Tiers: 0 core loop · 1 product completeness · 2 depth · 3 polish. `[x]` = verified.

## Core workflows (Tier 0/1)

| # | Feature | Actor | Workflow | Data/API | UI surface | Edge cases | Tier |
|---|---------|-------|----------|----------|------------|------------|------|
| 1 | Register | guest | form → 201 + cookie | POST /api/auth/register | /login register mode | dup email 409, weak pw 400 | 0 |
| 2 | Login/logout | user | cookie session | POST /api/auth/login, /logout | /login, avatar menu | wrong pw 401, tampered cookie 401 | 0 |
| 3 | Session boot | user | GET /me returns {user:null} 200 when anon | GET /api/auth/me | app shell gate | never 401 on /me | 0 |
| 4 | Calendars list | user | own + shared calendars | GET /api/calendars | left rail list w/ checkboxes | empty → CTA | 0 |
| 5 | Calendar create | user | name+color → appears in rail | POST /api/calendars | rail + button, modal | name required, color enum | 0 |
| 6 | Calendar edit/delete | owner | rename/recolor/delete (events cascade) | PATCH/DELETE /api/calendars/:id | rail menu | viewer 403, hidden 404 | 1 |
| 7 | Calendar visibility toggle | user | checkbox hides events | client state | rail checkbox | — | 0 |
| 8 | Event create (timed) | user | title, start/end, calendar | POST /api/events | editor popover/modal | end<=start 400 | 0 |
| 9 | Event create (all-day) | user | all-day toggle | POST /api/events | editor | date-only | 0 |
| 10 | Event create (multi-day) | user | end date > start | POST /api/events | editor | spans days in grid | 1 |
| 11 | Event edit/delete | editor | PATCH/DELETE | /api/events/:id | editor, detail panel | viewer 403 | 0 |
| 12 | Recurrence daily/weekly/monthly | user | rule + until/count bounded | POST /api/events | editor recurrence select | expansion capped 366 | 1 |
| 13 | Range expansion | user | ?from&to returns occurrences | GET /api/events?from&to | all views | recurring instances materialized | 0 |
| 14 | Reminders | user | none/5m/15m/1h/1d | event.reminders[] | editor select | multiple allowed | 1 |
| 15 | Guests + RSVP | guest/user | add guests, RSVP yes/no/maybe | event.guests[], PATCH rsvp | editor + detail | self-RSVP only own | 1 |
| 16 | Busy/free | user | show-as toggle | event.showAs | editor | free excluded from focus calc | 2 |
| 17 | Location/description | user | text fields | event fields | editor/detail | length caps | 1 |
| 18 | Week view | user | 7-day grid, time slots 00–24 | range API | main grid | now-line | 0 |
| 19 | Month view | user | month cells w/ chips | range API | main grid | overflow +n more | 0 |
| 20 | Day view | user | single day timeline | range API | main grid | — | 1 |
| 21 | Schedule view | user | agenda list grouped by day | range API | main grid | empty day skipped | 1 |
| 22 | Mini-month nav | user | click day → jump; arrows | client | left rail | today ring | 0 |
| 23 | Prev/next/today | user | header arrows + Today | client | header | — | 0 |
| 24 | View switcher | user | Week/Month/Day/Schedule | client | header segmented | persisted in settings | 1 |
| 25 | Search | user | q escaped regex, title/desc/location | GET /api/search?q= | header search → results panel | q=".*" safe, min 2 chars | 1 |
| 26 | Day detail panel | user | click day/event → right panel agenda | range API | right panel | empty state | 0 |
| 27 | Settings | user | profile name, week start, default view, time format | GET/PATCH /api/settings | settings modal/page | locked fields 400 | 1 |
| 28 | Drag-to-create on grid | user | drag empty slot → editor prefilled | POST /api/events | week/day grid | click also opens | 3 ★creative |
| 29 | Focus-time suggestions | user | task-like events → free-slot blocks | GET /api/focus?from&to | right panel tab | busy/free aware | 3 ★creative |
| 30 | Meeting notes (linked pages) | user | note page per event, editable | GET/PATCH /api/notes/:eventId | detail panel notes tab | simulated pages | 2 ★creative |
| 31 | Weekly review digest | user | stats: meetings, focus, busiest day | GET /api/digest?week= | right panel tab | empty week honest | 3 ★creative |
| 32 | Calendar sharing roles | owner | share viewer/editor by email | calendar.members[] | calendar menu → share modal | viewer cannot edit 403 | 1 ★creative |
| 33 | Keyboard shortcuts | user | t=today, arrows navigate, n=new | client | global | ignored in inputs | 3 |
| 34 | Toasts | user | success/error feedback | client | toast stack | aria-live | 3 |
| 35 | Loading skeletons | user | grid/rail skeleton geometry | client | all views | — | 3 |
| 36 | Empty states | user | no events day/week | client | panels | CTA create | 3 |
| 37 | Health check | ops | GET /api/health | route | — | DB ping | 1 |
| 38 | Ownership-hiding 404 | user | foreign calendar/event → 404 | services | — | never 403 leak | 1 |
| 39 | Central error envelope | all | {error:{code,message}} | lib/errors | api-client | no stack leaks | 1 |
| 40 | Idempotent seed | ops | seedKey upserts, twice=no-op | scripts/seed.ts | — | DB guard _ref | 1 |
| 41 | Event-shaped mutations | system | publish() seam | lib/events | — | logged no-op | 2 |
| 42 | Responsive | user | <1024 rail collapses, panels overlay | CSS | all | 375px usable | 2 |
| 43 | Focus block create | user | accept suggestion → real event | POST /api/events | focus tab | overlap rechecked | 3 ★creative |
| 44 | Digest export copy | user | copy summary text | client clipboard | digest tab | — | 3 ★creative |

## Creative enhancements (beyond core)
1. **Drag-to-create** on week/day grid (#28) — drag across slots opens editor prefilled.
2. **Focus-time auto-suggestions** (#29, #43) — finds free 60–120m gaps, suggests blocks for task-like events (titles containing write/review/plan/focus/deep…), one click creates a real "Focus: …" event.
3. **Meeting notes linked pages** (#30) — each event has a simulated note page (title + body blocks), editable from detail panel.
4. **Weekly review digest** (#31, #44) — meeting hours, focus hours, busiest day, RSVP counts, copyable text summary.
5. **Calendar sharing roles** (#32) — owner shares calendars as viewer/editor by email; enforced server-side.
