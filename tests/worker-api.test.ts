import { describe, expect, it } from "vitest";
import { createApp } from "../worker/app";
import { createDisabledAuth } from "../worker/auth";
import type { Db, PublicCampaignRow, TimelineRow } from "../worker/db";

const campaign: PublicCampaignRow = {
  slug: "agency-nursing-2022-26-pilot",
  title: "Ontario hospital private nursing agency spending, 2022-26",
  question: "How much did five major Ontario hospital systems spend?",
  status: "researched",
  legislation: "FIPPA",
  recordsStart: "2022-04-01",
  recordsEnd: "2026-03-31",
  outputDescription: "A public dataset with source records.",
  dataStatus: "demo-only",
  institutionCount: 5,
  places: [{ code: "on", name: "Ontario" }],
};

function timelineRow(overrides: Partial<TimelineRow> = {}): TimelineRow {
  return {
    id: "12",
    campaignId: "agency-nursing-2022-26-pilot",
    requestRef: null,
    type: "research-completed",
    occurredOn: "2026-10-05",
    title: "Pilot research completed",
    detail: null,
    approvedBy: "Tim Powell",
    approvedAt: "2026-10-05T16:00:00.000Z",
    ...overrides,
  };
}

function makeDb(overrides: Partial<Db> = {}): Db {
  return {
    health: async () => true,
    listPublicCampaigns: async () => [campaign],
    publicCampaign: async (slug) => slug === campaign.slug ? campaign : null,
    campaignTimeline: async () => [
      timelineRow(),
      timelineRow({ id: "13", type: "routes-verified", occurredOn: "2026-10-06" }),
    ],
    findStaffByEmail: async () => null,
    createRequestEvent: async () => null,
    ...overrides,
  };
}

function makeApp(db: Db | null) {
  return createApp({ db, operatorAuth: createDisabledAuth() });
}

describe("createApp", () => {
  it("reports health with the database state", async () => {
    const app = makeApp(makeDb());
    const response = await app.request("/api/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      service: "common-record-api",
      database: "up",
    });
  });

  it("reports health without a configured database", async () => {
    const app = makeApp(null);
    const response = await app.request("/api/health");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: true,
      service: "common-record-api",
      database: "not-configured",
    });
  });

  it("reports a down database without failing the service", async () => {
    const app = makeApp(makeDb({ health: async () => false }));
    const response = await app.request("/api/health");
    expect((await response.json()).database).toBe("down");
  });

  it("returns the public timeline for a campaign slug", async () => {
    const app = makeApp(makeDb());
    const response = await app.request(
      "/api/campaigns/agency-nursing-2022-26-pilot/timeline",
    );
    expect(response.status).toBe(200);
    const payload = (await response.json()) as { events: TimelineRow[] };
    expect(payload.events).toHaveLength(2);
    expect(payload.events[0]).toMatchObject({
      id: "12",
      campaignId: "agency-nursing-2022-26-pilot",
      type: "research-completed",
      occurredOn: "2026-10-05",
      approvedBy: "Tim Powell",
      approvedAt: "2026-10-05T16:00:00.000Z",
    });
  });

  it("returns only the public campaign projection for discovery and detail", async () => {
    const app = makeApp(makeDb());
    const list = await app.request("/api/campaigns");
    expect(list.status).toBe(200);
    expect(await list.json()).toEqual({ campaigns: [campaign] });
    const detail = await app.request(`/api/campaigns/${campaign.slug}`);
    expect(detail.status).toBe(200);
    expect(await detail.json()).toEqual({ campaign });
    expect((await app.request("/api/campaigns/unknown")).status).toBe(404);
  });

  it("fails closed when campaign discovery cannot reach the database", async () => {
    expect((await makeApp(null).request("/api/campaigns")).status).toBe(503);
    const broken = makeApp(makeDb({ listPublicCampaigns: async () => { throw new Error("down"); } }));
    expect((await broken.request("/api/campaigns")).status).toBe(503);
    expect((await broken.request("/api/campaigns/Bad_Slug")).status).toBe(404);
  });

  it("returns 503 for the timeline when no database is configured", async () => {
    const app = makeApp(null);
    const response = await app.request("/api/campaigns/whatever/timeline");
    expect(response.status).toBe(503);
  });

  it("returns 503 when the database query fails", async () => {
    const app = makeApp(
      makeDb({
        campaignTimeline: async () => {
          throw new Error("connection refused");
        },
      }),
    );
    const response = await app.request("/api/campaigns/whatever/timeline");
    expect(response.status).toBe(503);
  });

  it("rejects malformed campaign slugs", async () => {
    const app = makeApp(makeDb());
    const response = await app.request("/api/campaigns/Bad_Slug/timeline");
    expect(response.status).toBe(404);
  });

  it("returns JSON 404 for unknown API routes", async () => {
    const app = makeApp(makeDb());
    const response = await app.request("/api/nope");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Unknown API route." });
  });
});
