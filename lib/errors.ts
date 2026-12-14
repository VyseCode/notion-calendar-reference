import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;
  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (msg = "Validation failed", details?: unknown) => new ApiError(400, "bad_request", msg, details);
export const unauthorized = (msg = "Authentication required") => new ApiError(401, "unauthorized", msg);
export const forbidden = (msg = "Forbidden") => new ApiError(403, "forbidden", msg);
export const notFound = (msg = "Not found") => new ApiError(404, "not_found", msg);
export const conflict = (msg = "Conflict") => new ApiError(409, "conflict", msg);

export function errorResponse(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { ok: false, error: { code: err.code, message: err.message, ...(err.details !== undefined ? { details: err.details } : {}) } },
      { status: err.status, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  if (err instanceof ZodError) {
    return NextResponse.json(
      { ok: false, error: { code: "bad_request", message: "Validation failed", details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })) } },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const e = err as { code?: number; name?: string; message?: string };
  if (e?.code === 11000) {
    return NextResponse.json({ ok: false, error: { code: "conflict", message: "Resource already exists" } }, { status: 409 });
  }
  if (e?.name === "CastError") {
    return NextResponse.json({ ok: false, error: { code: "bad_request", message: "Invalid identifier" } }, { status: 400 });
  }
  console.error("[daypage] unhandled error", err);
  const isDb = /connect|ECONNREFUSED|Mongo/i.test(e?.message ?? "");
  return NextResponse.json(
    { ok: false, error: { code: isDb ? "unavailable" : "internal", message: isDb ? "Database unavailable" : "Internal server error" } },
    { status: isDb ? 503 : 500, headers: { "Cache-Control": "private, no-store" } },
  );
}

export function ok<T>(data: T, status = 200, meta?: Record<string, unknown>): NextResponse {
  return NextResponse.json({ ok: true, data, ...(meta ? { meta } : {}) }, { status, headers: { "Cache-Control": "private, no-store" } });
}
