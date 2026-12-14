import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Types } from "mongoose";
import { canSeeCalendar, canEditCalendar, myRoleFor } from "@/lib/domain/calendars/service";
import { toPublicUser } from "@/lib/domain/auth/service";

const owner = new Types.ObjectId();
const editor = new Types.ObjectId();
const viewer = new Types.ObjectId();
const stranger = new Types.ObjectId();

function cal() {
  return {
    _id: new Types.ObjectId(),
    ownerId: owner,
    name: "Work",
    color: "#2383e2",
    description: "",
    members: [
      { userId: editor, email: "ed@example.test", role: "editor" as const },
      { userId: viewer, email: "vw@example.test", role: "viewer" as const },
    ],
    createdAt: new Date(),
    updatedAt: new Date(),
  } as never;
}

describe("calendar permission matrix", () => {
  it("owner sees and edits", () => {
    const c = cal();
    assert.equal(myRoleFor(c, String(owner)), "owner");
    assert.equal(canSeeCalendar(c, String(owner)), true);
    assert.equal(canEditCalendar(c, String(owner)), true);
  });
  it("editor sees and edits", () => {
    const c = cal();
    assert.equal(myRoleFor(c, String(editor)), "editor");
    assert.equal(canSeeCalendar(c, String(editor)), true);
    assert.equal(canEditCalendar(c, String(editor)), true);
  });
  it("viewer sees but cannot edit", () => {
    const c = cal();
    assert.equal(myRoleFor(c, String(viewer)), "viewer");
    assert.equal(canSeeCalendar(c, String(viewer)), true);
    assert.equal(canEditCalendar(c, String(viewer)), false);
  });
  it("stranger cannot see (ownership-hiding 404 upstream)", () => {
    const c = cal();
    assert.equal(canSeeCalendar(c, String(stranger)), false);
    assert.equal(canEditCalendar(c, String(stranger)), false);
  });
});

describe("serialization safety", () => {
  it("public user never includes passwordHash", () => {
    const pub = toPublicUser({ _id: owner, email: "a@b.test", name: "A", color: "#2383e2", passwordHash: "secret" } as never);
    assert.equal("passwordHash" in pub, false);
    assert.deepEqual(Object.keys(pub).sort(), ["color", "email", "id", "name"]);
  });
});
