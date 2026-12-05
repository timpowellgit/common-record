import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { OperatorAuth } from "./auth";
import type { Db, StaffUser, WorkflowPreflight } from "./db";
import { isJsonWrite, isSameOriginWrite } from "./security";

type Env = { Variables: { staff: StaffUser } };
type Dependencies = { db: Db | null; operatorAuth: OperatorAuth };

const slugPattern = /^[a-z0-9][a-z0-9-]{0,79}$/;
const requestIdPattern = /^[a-z0-9][a-z0-9:-]{0,119}$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const readRoles = new Set(["researcher", "operator", "editor", "administrator"]);
const writeRoles = new Set(["operator", "administrator"]);
const preflightBooleans = ["route", "fee", "wording", "enclosures"] as const;
const preflightDates = ["routeConfirmedOn", "feeConfirmedOn"] as const;
const submissionKinds = new Set(["online-portal", "email", "mail"]);

function officialHttpsUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 1000) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      !url.port && /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(url.hostname) &&
      !/^\d+(?:\.\d+)+$/.test(url.hostname) && url.hostname !== "localhost";
  } catch {
    return false;
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !datePattern.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parsePreflight(value: unknown): WorkflowPreflight | null {
  if (!isObject(value)) return null;
  const allowed = new Set<string>([...preflightBooleans, ...preflightDates]);
  if (Object.keys(value).some((key) => !allowed.has(key))) return null;
  for (const key of preflightBooleans) {
    if (value[key] !== undefined && typeof value[key] !== "boolean") return null;
  }
  for (const key of preflightDates) {
    if (value[key] !== undefined && !validDate(value[key])) return null;
  }
  return value as WorkflowPreflight;
}

/**
 * Mount at /api/operator in worker/app.ts. This router has its own Access and
 * staff-role checks, so it also fails closed if mounted outside that router.
 */
export function createRequestApi({ db, operatorAuth }: Dependencies) {
  const app = new Hono<Env>();

  app.use("*", bodyLimit({
    maxSize: 8 * 1024,
    onError: (c) => c.json({ error: "Operator request body is too large." }, 413),
  }));

  app.use("*", async (c, next) => {
    if (!db?.listOperatorRequests || !db.patchOperatorRequest) {
      return c.json({ error: "Request workflow is not configured." }, 503);
    }
    const identity = await operatorAuth.authenticate(c.req.raw);
    if (!identity) return c.json({ error: "Operator access required." }, 401);
    if (!isSameOriginWrite(c.req.raw)) return c.json({ error: "A same-origin request is required." }, 403);
    if (!isJsonWrite(c.req.raw)) return c.json({ error: "An application/json body is required." }, 415);
    try {
      const staff = await db.findStaffByEmail(identity.email);
      if (!staff || !readRoles.has(staff.role)) {
        return c.json({ error: "Staff access required." }, 403);
      }
      c.set("staff", staff);
      await next();
    } catch {
      return c.json({ error: "Staff access is temporarily unavailable." }, 503);
    }
  });

  app.get("/campaigns/:slug/requests", async (c) => {
    const slug = c.req.param("slug");
    if (!slugPattern.test(slug)) return c.json({ error: "Unknown campaign." }, 404);
    try {
      const requests = await db!.listOperatorRequests!(slug);
      return c.json({ requests });
    } catch {
      return c.json({ error: "Requests are temporarily unavailable." }, 503);
    }
  });

  app.patch("/campaigns/:slug/requests/:externalId", async (c) => {
    const staff = c.get("staff");
    if (!writeRoles.has(staff.role)) {
      return c.json({ error: "Operator role required to edit requests." }, 403);
    }
    const campaignSlug = c.req.param("slug");
    const externalId = c.req.param("externalId");
    if (!slugPattern.test(campaignSlug) || !requestIdPattern.test(externalId)) {
      return c.json({ error: "Unknown request." }, 404);
    }
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "Expected a JSON body." }, 400);
    }
    if (!isObject(body)) return c.json({ error: "Expected a JSON object." }, 400);
    const allowed = new Set(["version", "status", "preflight", "note"]);
    if (Object.keys(body).some((key) => !allowed.has(key))) {
      return c.json({ error: "Unsupported or private request field." }, 400);
    }
    const version = body.version;
    if (!Number.isSafeInteger(version) || (version as number) < 0) {
      return c.json({ error: "A non-negative request version is required." }, 400);
    }
    if (!["status", "preflight", "note"].some((key) => key in body)) {
      return c.json({ error: "No request changes were supplied." }, 400);
    }
    if (body.status !== undefined && body.status !== "draft" && body.status !== "approved") {
      return c.json({ error: "Only draft and approved status changes are enabled." }, 400);
    }
    let preflight: WorkflowPreflight | undefined;
    if ("preflight" in body) {
      const parsed = parsePreflight(body.preflight);
      if (parsed === null) return c.json({ error: "Invalid preflight checklist." }, 400);
      preflight = parsed;
    }
    let note: string | undefined;
    if ("note" in body) {
      if (typeof body.note !== "string" || body.note.trim().length === 0 || body.note.length > 2000) {
        return c.json({ error: "A note must contain 1 to 2000 characters." }, 400);
      }
      note = body.note.trim();
    }
    try {
      const result = await db!.patchOperatorRequest!({
        campaignSlug,
        externalId,
        expectedVersion: version as number,
        status: body.status as "draft" | "approved" | undefined,
        preflight,
        note,
        actorId: staff.id,
      });
      if (result.status === "not-found") return c.json({ error: "Unknown request." }, 404);
      if (result.status === "conflict") {
        return c.json({ error: "Request changed or approval preflight is incomplete. Reload and review it." }, 409);
      }
      return c.json({ request: result.request });
    } catch {
      return c.json({ error: "The request could not be saved." }, 503);
    }
  });

  app.post("/campaigns/:slug/requests/:externalId/route-review", async (c) => {
    const staff = c.get("staff");
    if (!writeRoles.has(staff.role)) return c.json({ error: "Operator role required to review routes." }, 403);
    if (!db?.reviewFilingRoute) return c.json({ error: "Route review is not configured." }, 503);
    const campaignSlug = c.req.param("slug");
    const externalId = c.req.param("externalId");
    if (!slugPattern.test(campaignSlug) || !requestIdPattern.test(externalId)) {
      return c.json({ error: "Unknown request." }, 404);
    }
    if (c.req.header("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return c.json({ error: "A JSON request is required." }, 415);
    }
    const origin = c.req.header("origin");
    if (origin && origin !== new URL(c.req.url).origin) {
      return c.json({ error: "Cross-origin route changes are not allowed." }, 403);
    }
    let body: unknown;
    try { body = await c.req.json(); } catch { return c.json({ error: "Expected a JSON body." }, 400); }
    if (!isObject(body)) return c.json({ error: "Expected a JSON object." }, 400);
    const allowed = new Set([
      "requestVersion", "routeVersion", "submissionKind", "destination", "instructions",
      "applicationFeeCents", "sourceUrl", "reviewNote", "confirmedOfficialSource",
      "confirmedFeeAndContact",
    ]);
    if (Object.keys(body).some((key) => !allowed.has(key))) {
      return c.json({ error: "Unsupported route field." }, 400);
    }
    if (!Number.isSafeInteger(body.requestVersion) || (body.requestVersion as number) < 0 ||
        !Number.isSafeInteger(body.routeVersion) || (body.routeVersion as number) < 1) {
      return c.json({ error: "Current request and route versions are required." }, 400);
    }
    if (!submissionKinds.has(body.submissionKind as string)) {
      return c.json({ error: "Choose a filing method." }, 400);
    }
    const destination = typeof body.destination === "string" ? body.destination.trim() : "";
    if (destination.length < 5 || destination.length > 500) {
      return c.json({ error: "A filing destination of 5 to 500 characters is required." }, 400);
    }
    if (body.instructions !== null && body.instructions !== undefined &&
        (typeof body.instructions !== "string" || body.instructions.length > 2000)) {
      return c.json({ error: "Instructions must be at most 2000 characters." }, 400);
    }
    if (!Number.isSafeInteger(body.applicationFeeCents) ||
        (body.applicationFeeCents as number) < 0 || (body.applicationFeeCents as number) > 100000) {
      return c.json({ error: "Enter an application fee from $0 to $1,000." }, 400);
    }
    if (!officialHttpsUrl(body.sourceUrl)) {
      return c.json({ error: "An official HTTPS source URL is required." }, 400);
    }
    const reviewNote = typeof body.reviewNote === "string" ? body.reviewNote.trim() : "";
    if (reviewNote.length < 15 || reviewNote.length > 1000 ||
        body.confirmedOfficialSource !== true || body.confirmedFeeAndContact !== true) {
      return c.json({ error: "Record your review and confirm the official source, fee, and contact." }, 400);
    }
    try {
      const result = await db.reviewFilingRoute({
        campaignSlug,
        externalId,
        expectedRequestVersion: body.requestVersion as number,
        expectedRouteVersion: body.routeVersion as number,
        submissionKind: body.submissionKind as "online-portal" | "email" | "mail",
        destination,
        instructions: typeof body.instructions === "string" ? body.instructions.trim() || null : null,
        applicationFeeCents: body.applicationFeeCents as number,
        sourceUrl: body.sourceUrl,
        reviewNote,
        actorId: staff.id,
      });
      if (result.status === "not-found") return c.json({ error: "Unknown request." }, 404);
      if (result.status === "conflict") {
        return c.json({ error: "The request or institution route changed. Reload before reviewing it." }, 409);
      }
      return c.json({ request: result.request });
    } catch {
      return c.json({ error: "The route review could not be saved." }, 503);
    }
  });

  return app;
}
