import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { registerSchema, loginSchema } from "@/lib/domain/auth/schema";
import { createCalendarSchema, patchCalendarSchema, shareCalendarSchema } from "@/lib/domain/calendars/schema";
import { createEventSchema, patchEventSchema, rsvpSchema } from "@/lib/domain/events/schema";
import { patchNoteSchema } from "@/lib/domain/notes/schema";
import { patchSettingsSchema } from "@/lib/domain/settings";
import { clampLimit, clampPage, escapeRegex, encodeCursor, decodeCursor } from "@/lib/pagination";

const OID = "507f1f77bcf86cd799439011";

describe("auth schemas", () => {
  it("register accepts valid payload and lowercases email", () => {
    const r = registerSchema.parse({ email: "  Maya@Example.TEST ", name: " Maya ", password: "Demo1234!" });
    assert.equal(r.email, "maya@example.test");
    assert.equal(r.name, "Maya");
  });
  it("register rejects weak password and unknown fields", () => {
    assert.throws(() => registerSchema.parse({ email: "a@b.test", name: "A", password: "short" }));
    assert.throws(() => registerSchema.parse({ email: "a@b.test", name: "A", password: "Demo1234!", role: "admin" }));
  });
  it("login rejects missing password", () => {
    assert.throws(() => loginSchema.parse({ email: "a@b.test" }));
  });
});

describe("calendar schemas", () => {
  it("create defaults color", () => {
    const r = createCalendarSchema.parse({ name: "Work" });
    assert.equal(r.color, "#2383e2");
  });
  it("create rejects unknown color", () => {
    assert.throws(() => createCalendarSchema.parse({ name: "Work", color: "#000000" }));
  });
  it("patch rejects empty and locked fields", () => {
    assert.throws(() => patchCalendarSchema.parse({}));
    assert.throws(() => patchCalendarSchema.parse({ ownerId: OID }));
    assert.throws(() => patchCalendarSchema.parse({ seedKey: "x" }));
  });
  it("share requires valid role", () => {
    assert.equal(shareCalendarSchema.parse({ email: "a@b.test", role: "editor" }).role, "editor");
    assert.throws(() => shareCalendarSchema.parse({ email: "a@b.test", role: "owner" }));
  });
});

describe("event schemas", () => {
  const base = {
    calendarId: OID,
    title: "Standup",
    start: "2026-12-14T09:30:00.000Z",
    end: "2026-12-14T09:45:00.000Z",
  };
  it("create accepts minimal payload with defaults", () => {
    const r = createEventSchema.parse(base);
    assert.equal(r.allDay, false);
    assert.equal(r.recurrence, null);
    assert.deepEqual(r.guests, []);
  });
  it("create rejects end <= start", () => {
    assert.throws(() => createEventSchema.parse({ ...base, end: "2026-12-14T09:30:00.000Z" }));
    assert.throws(() => createEventSchema.parse({ ...base, end: "2026-12-14T09:00:00.000Z" }));
  });
  it("create rejects unknown fields and bad calendar id", () => {
    assert.throws(() => createEventSchema.parse({ ...base, ownerId: OID }));
    assert.throws(() => createEventSchema.parse({ ...base, calendarId: "nope" }));
  });
  it("recurrence bounds enforced", () => {
    assert.throws(() => createEventSchema.parse({ ...base, recurrence: { freq: "yearly", interval: 1, until: null, count: null } }));
    assert.throws(() => createEventSchema.parse({ ...base, recurrence: { freq: "daily", interval: 99, until: null, count: null } }));
  });
  it("patch rejects empty and locked fields", () => {
    assert.throws(() => patchEventSchema.parse({}));
    assert.throws(() => patchEventSchema.parse({ id: OID }));
    assert.equal(patchEventSchema.parse({ title: "New" }).title, "New");
  });
  it("rsvp accepts only known statuses", () => {
    assert.equal(rsvpSchema.parse({ status: "accepted" }).status, "accepted");
    assert.throws(() => rsvpSchema.parse({ status: "yes" }));
  });
});

describe("note + settings schemas", () => {
  it("patch note rejects empty", () => {
    assert.throws(() => patchNoteSchema.parse({}));
    assert.equal(patchNoteSchema.parse({ body: "hi" }).body, "hi");
  });
  it("patch settings rejects locked fields", () => {
    assert.throws(() => patchSettingsSchema.parse({ userId: OID }));
    assert.equal(patchSettingsSchema.parse({ weekStartsOn: 0 }).weekStartsOn, 0);
  });
});

describe("pagination helpers", () => {
  it("clamps limit and page", () => {
    assert.equal(clampLimit("9999"), 100);
    assert.equal(clampLimit("0"), 1);
    assert.equal(clampLimit(null), 20);
    assert.equal(clampPage("999999"), 10000);
    assert.equal(clampPage("-3"), 1);
  });
  it("escapeRegex neutralizes metachars", () => {
    assert.equal(escapeRegex(".*"), "\\.\\*");
    assert.equal(escapeRegex("a+b?"), "a\\+b\\?");
    const rx = new RegExp(escapeRegex(".*"), "i");
    assert.equal(rx.test("anything"), false);
    assert.equal(rx.test("literal .* here"), true);
  });
  it("cursor round-trips and rejects tampering", () => {
    const c = encodeCursor(new Date("2026-12-14T10:00:00.000Z"), OID);
    const d = decodeCursor(c);
    assert.ok(d);
    assert.equal(d!.id, OID);
    assert.equal(d!.createdAt.toISOString(), "2026-12-14T10:00:00.000Z");
    assert.equal(decodeCursor("!!!not-base64!!!"), null);
    assert.equal(decodeCursor(Buffer.from(JSON.stringify({ c: "x", i: "bad" })).toString("base64url")), null);
  });
});
