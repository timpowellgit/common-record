import { describe, expect, it, vi } from "vitest";
import { createApp } from "../worker/app";
import type { OperatorAuth } from "../worker/auth";
import type { Db } from "../worker/db";

const signedIn: OperatorAuth = {
  authenticate: async () => ({ email: "staff@commonrecord.example", subject: "access-subject" }),
};

const event = {
  type: "submitted-and-delivered",
  occurredOn: "2026-10-06",
  title: "Request delivered",
};

function makeApp() {
  const createRequestEvent = vi.fn(async () => ({ id: "42", occurredOn: event.occurredOn }));
  const db: Db = {
    health: async () => true,
    listPublicCampaigns: async () => [],
    publicCampaign: async () => null,
    campaignTimeline: async () => [],
    findStaffByEmail: async () => ({
      id: "1", email: "staff@commonrecord.example", displayName: "Staff", role: "operator",
    }),
    createRequestEvent,
  };
  return { app: createApp({ db, operatorAuth: signedIn }), createRequestEvent };
}

const path = "/api/operator/campaigns/agency-nursing-2022-26-pilot/events";

function write(app: ReturnType<typeof createApp>, headers: Record<string, string>, body = JSON.stringify(event)) {
  return app.request(path, { method: "POST", headers, body });
}

describe("operator write security", () => {
  it("accepts a same-origin JSON write and sets defensive API headers", async () => {
    const { app, createRequestEvent } = makeApp();
    const response = await write(app, { origin: "http://localhost", "content-type": "application/json" });
    expect(response.status).toBe(201);
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(createRequestEvent).toHaveBeenCalledOnce();
  });

  it("rejects foreign, opaque, and missing origins before writing", async () => {
    const { app, createRequestEvent } = makeApp();
    for (const origin of ["https://attacker.example", "null", "http://localhost.attacker.example"]) {
      expect((await write(app, { origin, "content-type": "application/json" })).status).toBe(403);
    }
    expect((await write(app, { "content-type": "application/json" })).status).toBe(403);
    expect(createRequestEvent).not.toHaveBeenCalled();
  });

  it("accepts an exact-origin Referer when Origin is absent", async () => {
    const { app } = makeApp();
    const response = await write(app, {
      referer: "http://localhost/#/operator",
      "content-type": "application/json; charset=utf-8",
    });
    expect(response.status).toBe(201);
  });

  it("rejects simple form content types and oversized bodies", async () => {
    const { app, createRequestEvent } = makeApp();
    expect((await write(app, { origin: "http://localhost", "content-type": "text/plain" })).status).toBe(415);
    expect((await write(app, { origin: "http://localhost", "content-type": "application/json" }, "x".repeat(9 * 1024))).status).toBe(413);
    expect(createRequestEvent).not.toHaveBeenCalled();
  });
});
