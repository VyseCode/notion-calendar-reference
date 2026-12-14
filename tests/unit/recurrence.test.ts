import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { expandOccurrences } from "@/lib/domain/events/recurrence";
import { suggestFocusBlocks, isTaskLike, findFreeGaps } from "@/lib/domain/events/focus";
import { buildDigest } from "@/lib/domain/events/digest";
import type { OccurrenceDTO } from "@/lib/domain/types";

const d = (s: string) => new Date(s);

describe("expandOccurrences", () => {
  it("non-recurring inside window returns one", () => {
    const occ = expandOccurrences(d("2026-12-14T09:00:00Z"), d("2026-12-14T10:00:00Z"), null, d("2026-12-14T00:00:00Z"), d("2026-12-15T00:00:00Z"));
    assert.equal(occ.length, 1);
  });
  it("non-recurring outside window returns none", () => {
    const occ = expandOccurrences(d("2026-12-20T09:00:00Z"), d("2026-12-20T10:00:00Z"), null, d("2026-12-14T00:00:00Z"), d("2026-12-15T00:00:00Z"));
    assert.equal(occ.length, 0);
  });
  it("daily expansion across a week", () => {
    const occ = expandOccurrences(d("2026-12-14T09:30:00Z"), d("2026-12-14T09:45:00Z"), { freq: "daily", interval: 1, until: null, count: null }, d("2026-12-14T00:00:00Z"), d("2026-12-21T00:00:00Z"));
    assert.equal(occ.length, 7);
    assert.equal(occ[0].start.toISOString(), "2026-12-14T09:30:00.000Z");
    assert.equal(occ[6].start.toISOString(), "2026-12-20T09:30:00.000Z");
  });
  it("weekly with count stops at count", () => {
    const occ = expandOccurrences(d("2026-12-14T14:00:00Z"), d("2026-12-14T15:00:00Z"), { freq: "weekly", interval: 1, until: null, count: 3 }, d("2026-12-01T00:00:00Z"), d("2027-02-01T00:00:00Z"));
    assert.equal(occ.length, 3);
  });
  it("weekly with until stops after until", () => {
    const occ = expandOccurrences(d("2026-12-14T14:00:00Z"), d("2026-12-14T15:00:00Z"), { freq: "weekly", interval: 1, until: d("2026-12-28T23:59:59Z"), count: null }, d("2026-12-01T00:00:00Z"), d("2027-02-01T00:00:00Z"));
    assert.equal(occ.length, 3); // Dec 14, 21, 28
  });
  it("monthly clamps Jan 31 to Feb 28", () => {
    const occ = expandOccurrences(d("2026-01-31T10:00:00Z"), d("2026-01-31T11:00:00Z"), { freq: "monthly", interval: 1, until: null, count: 3 }, d("2026-01-01T00:00:00Z"), d("2026-06-01T00:00:00Z"));
    assert.equal(occ.length, 3);
    assert.equal(occ[1].start.getMonth(), 1);
    assert.equal(occ[1].start.getDate(), 28);
  });
  it("interval 2 weekly skips a week", () => {
    const occ = expandOccurrences(d("2026-12-14T14:00:00Z"), d("2026-12-14T15:00:00Z"), { freq: "weekly", interval: 2, until: null, count: 3 }, d("2026-12-01T00:00:00Z"), d("2027-03-01T00:00:00Z"));
    assert.equal(occ.length, 3);
    assert.equal(occ[1].start.toISOString(), "2026-12-28T14:00:00.000Z");
  });
  it("multi-day event overlapping window start is included", () => {
    const occ = expandOccurrences(d("2026-12-12T00:00:00Z"), d("2026-12-15T00:00:00Z"), null, d("2026-12-14T00:00:00Z"), d("2026-12-15T00:00:00Z"));
    assert.equal(occ.length, 1);
  });
  it("bounded: daily for a year caps at 366", () => {
    const occ = expandOccurrences(d("2026-01-01T09:00:00Z"), d("2026-01-01T10:00:00Z"), { freq: "daily", interval: 1, until: null, count: null }, d("2026-01-01T00:00:00Z"), d("2027-06-01T00:00:00Z"));
    assert.ok(occ.length <= 366);
  });
});

function occ(partial: Partial<OccurrenceDTO>): OccurrenceDTO {
  return {
    id: "507f1f77bcf86cd799439011",
    calendarId: "507f1f77bcf86cd799439012",
    ownerId: "507f1f77bcf86cd799439013",
    title: "Meeting",
    description: "",
    location: "",
    start: "2026-12-14T09:00:00.000Z",
    end: "2026-12-14T10:00:00.000Z",
    allDay: false,
    recurrence: null,
    reminders: [],
    guests: [],
    showAs: "busy",
    notePageId: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    occurrenceStart: "2026-12-14T09:00:00.000Z",
    occurrenceEnd: "2026-12-14T10:00:00.000Z",
    isRecurringInstance: false,
    ...partial,
  };
}

describe("focus suggestions", () => {
  it("detects task-like titles", () => {
    assert.equal(isTaskLike("Write launch spec"), true);
    assert.equal(isTaskLike("Review pull requests"), true);
    assert.equal(isTaskLike("Lunch"), false);
  });
  it("finds free gaps in working hours", () => {
    const from = new Date(2026, 11, 14, 0, 0, 0);
    const to = new Date(2026, 11, 15, 0, 0, 0);
    const gaps = findFreeGaps([], from, to, 60);
    assert.ok(gaps.length >= 1);
    assert.equal(new Date(gaps[0].start).getHours(), 8);
  });
  it("suggests a block paired with a task-like event", () => {
    const from = new Date(2026, 11, 14, 0, 0, 0);
    const to = new Date(2026, 11, 15, 0, 0, 0);
    const occs = [occ({ title: "Write launch spec", occurrenceStart: new Date(2026, 11, 14, 14).toISOString(), occurrenceEnd: new Date(2026, 11, 14, 15).toISOString() })];
    const suggestions = suggestFocusBlocks(occs, from, to);
    assert.ok(suggestions.length >= 1);
    assert.match(suggestions[0].title, /Focus/);
    assert.ok(suggestions[0].minutes >= 60);
  });
  it("free events do not block gaps", () => {
    const from = new Date(2026, 11, 14, 0, 0, 0);
    const to = new Date(2026, 11, 15, 0, 0, 0);
    const occs = [occ({ title: "Hold", showAs: "free", occurrenceStart: new Date(2026, 11, 14, 9).toISOString(), occurrenceEnd: new Date(2026, 11, 14, 17).toISOString() })];
    const gaps = findFreeGaps(occs, from, to, 60);
    assert.ok(gaps.some((g) => g.end - g.start >= 8 * 3600 * 1000));
  });
});

describe("weekly digest", () => {
  it("aggregates minutes, busiest day, rsvps", () => {
    const occs = [
      occ({ title: "Meeting A", occurrenceStart: "2026-12-14T09:00:00.000Z", occurrenceEnd: "2026-12-14T10:00:00.000Z", guests: [{ userId: null, email: "a@b.test", name: "A", rsvp: "accepted" }] }),
      occ({ id: "507f1f77bcf86cd799439099", title: "Focus: deep work", occurrenceStart: "2026-12-14T11:00:00.000Z", occurrenceEnd: "2026-12-14T13:00:00.000Z" }),
      occ({ id: "507f1f77bcf86cd799439098", title: "Meeting B", occurrenceStart: "2026-12-15T09:00:00.000Z", occurrenceEnd: "2026-12-15T09:30:00.000Z", guests: [{ userId: null, email: "c@d.test", name: "C", rsvp: "declined" }] }),
    ];
    const digest = buildDigest(occs, d("2026-12-14T00:00:00Z"), d("2026-12-21T00:00:00Z"));
    assert.equal(digest.totalEvents, 3);
    assert.equal(digest.meetingMinutes, 90);
    assert.equal(digest.focusMinutes, 120);
    assert.equal(digest.rsvpCounts.accepted, 1);
    assert.equal(digest.rsvpCounts.declined, 1);
    assert.ok(digest.busiestDay);
    assert.match(digest.summary, /3 events/);
  });
  it("empty week produces honest summary", () => {
    const digest = buildDigest([], d("2026-12-14T00:00:00Z"), d("2026-12-21T00:00:00Z"));
    assert.equal(digest.totalEvents, 0);
    assert.match(digest.summary, /No events/);
  });
});
