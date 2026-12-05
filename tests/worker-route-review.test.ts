import { describe, expect, it, vi } from "vitest";
import type { OperatorAuth } from "../worker/auth";
import type { Db, FilingRouteReview, OperatorRequestRow, StaffUser } from "../worker/db";
import { createRequestApi } from "../worker/request-api";

const staff: StaffUser = { id: "1", email: "operator@example.test", displayName: "Operator", role: "operator" };
const signedIn: OperatorAuth = { authenticate: async () => ({ email: staff.email, subject: "access" }) };
const anonymous: OperatorAuth = { authenticate: async () => null };
const request: OperatorRequestRow = {
  id: "pilot:uhn", campaignId: "pilot", campaignTitle: "Pilot", institution: "UHN",
  filingMethod: "mail", filingDestination: "Toronto office",
  filingRoute: { version: 1, instructions: null, sourceUrl: "https://www.uhn.ca/privacy",
    verifiedOn: "2026-10-05", expiresOn: "2026-11-04", isCurrent: true,
    feeStatus: "verified", contactStatus: "verified" },
  status: "draft", applicationFeeCents: 500, quotedFeeCents: null,
  filedOn: null, dueOn: null, operatorNotes: "", updatedAt: "2026-10-05T00:00:00Z",
  version: 0, preflight: {}, activity: [],
};
const body = {
  requestVersion: 0, routeVersion: 1, submissionKind: "mail",
  destination: "Freedom of Information Office, Toronto",
  instructions: "Mail the completed letter.", applicationFeeCents: 500,
  sourceUrl: "https://www.uhn.ca/privacy", reviewNote: "Checked the official filing route and fee today.",
  confirmedOfficialSource: true, confirmedFeeAndContact: true,
};

function makeDb(overrides: Partial<Db> = {}): Db {
  return {
    health: async () => true, campaignTimeline: async () => [],
    listPublicCampaigns: async () => [], publicCampaign: async () => null,
    findStaffByEmail: async () => staff, createRequestEvent: async () => null,
    listOperatorRequests: async () => [request],
    patchOperatorRequest: async () => ({ status: "updated", request }),
    reviewFilingRoute: async () => ({ status: "updated", request: { ...request, version: 1 } }),
    ...overrides,
  };
}

const path = "/campaigns/pilot/requests/pilot:uhn/route-review";
function post(db: Db, value: unknown = body, auth = signedIn, headers: Record<string, string> = {}) {
  return createRequestApi({ db, operatorAuth: auth }).request(path, {
    method: "POST", headers: { "content-type": "application/json", origin: "http://localhost", ...headers },
    body: JSON.stringify(value),
  });
}

describe("operator route review", () => {
  it("requires Access identity and operator role", async () => {
    expect((await post(makeDb(), body, anonymous)).status).toBe(401);
    const researcher = makeDb({ findStaffByEmail: async () => ({ ...staff, role: "researcher" }) });
    expect((await post(researcher)).status).toBe(403);
    const unknown = makeDb({ findStaffByEmail: async () => null });
    expect((await post(unknown)).status).toBe(403);
  });

  it("requires same-origin JSON and rejects unsafe or incomplete evidence", async () => {
    expect((await post(makeDb(), body, signedIn, { origin: "https://evil.example" })).status).toBe(403);
    expect((await post(makeDb(), body, signedIn, { origin: "" })).status).toBe(403);
    expect((await post(makeDb(), body, signedIn, { "content-type": "text/plain" })).status).toBe(415);
    for (const bad of [
      { sourceUrl: "javascript:alert(1)" },
      { sourceUrl: "http://www.uhn.ca/privacy" },
      { sourceUrl: "https://user:pass@www.uhn.ca/privacy" },
      { sourceUrl: "https://127.0.0.1/foi" },
      { confirmedOfficialSource: false },
      { confirmedFeeAndContact: false },
      { requestVersion: -1 },
      { applicationFeeCents: -1 },
      { requesterName: "Private" },
    ]) {
      expect((await post(makeDb(), { ...body, ...bad })).status).toBe(400);
    }
  });

  it("passes a bounded, versioned review to the database and returns its authoritative request", async () => {
    const reviewFilingRoute = vi.fn(async (_review: FilingRouteReview) => ({
      status: "updated" as const, request: { ...request, version: 1 },
    }));
    const response = await post(makeDb({ reviewFilingRoute }));
    expect(response.status).toBe(200);
    expect((await response.json()).request.version).toBe(1);
    expect(reviewFilingRoute).toHaveBeenCalledWith({
      campaignSlug: "pilot", externalId: "pilot:uhn", expectedRequestVersion: 0,
      expectedRouteVersion: 1, submissionKind: "mail",
      destination: body.destination, instructions: body.instructions,
      applicationFeeCents: 500, sourceUrl: body.sourceUrl,
      reviewNote: body.reviewNote, actorId: staff.id,
    });
  });

  it("reports stale versions and storage failures without claiming success", async () => {
    expect((await post(makeDb({ reviewFilingRoute: async () => ({ status: "conflict" }) }))).status).toBe(409);
    expect((await post(makeDb({ reviewFilingRoute: async () => { throw new Error("down"); } }))).status).toBe(503);
  });
});
