import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { createDbFromConnectionString, type FilingRouteReview } from "../worker/db";

const connectionString = process.env.CR_ROUTE_REVIEW_TEST_DB_URL;

describe.skipIf(!connectionString)("route review against migrated PostgreSQL", () => {
  it("versions an official route, resets preflight, audits changes, and refuses stale or unsafe reviews", async () => {
    const db = createDbFromConnectionString(connectionString!);
    const campaignSlug = "agency-nursing-2022-26-pilot";
    const initial = (await db.listOperatorRequests!(campaignSlug)).find((request) => request.id.endsWith(":uhn"))!;
    const staff = (await db.findStaffByEmail("tim@commonrecord.example"))!;
    const reviewed = await db.patchOperatorRequest!({
      campaignSlug, externalId: initial.id, expectedVersion: initial.version,
      preflight: { route: true, fee: true, routeConfirmedOn: "2026-10-05", feeConfirmedOn: "2026-10-05" },
      actorId: staff.id,
    });
    expect(reviewed.status).toBe("updated");
    if (reviewed.status !== "updated") return;

    const input: FilingRouteReview = {
      campaignSlug, externalId: initial.id,
      expectedRequestVersion: reviewed.request.version,
      expectedRouteVersion: initial.filingRoute.version,
      submissionKind: "mail", destination: "Updated FOI Office, Toronto ON",
      instructions: "Mail the signed letter and fee.", applicationFeeCents: 500,
      sourceUrl: "https://www.uhn.ca/privacy/foi", reviewNote: "Reviewed the official route, fee, and contact today.",
      actorId: staff.id,
    };
    expect((await db.reviewFilingRoute!({ ...input, sourceUrl: "https://www.uhn.ca.evil.example/foi" })).status).toBe("conflict");
    expect((await db.reviewFilingRoute!({ ...input, expectedRequestVersion: 0 })).status).toBe("conflict");
    expect((await db.reviewFilingRoute!({ ...input, expectedRouteVersion: 0 })).status).toBe("conflict");

    const updated = await db.reviewFilingRoute!(input);
    expect(updated.status).toBe("updated");
    if (updated.status !== "updated") return;
    expect(updated.request.filingRoute).toMatchObject({
      version: initial.filingRoute.version + 1,
      sourceUrl: input.sourceUrl, feeStatus: "verified", contactStatus: "verified", isCurrent: true,
    });
    expect(updated.request.filingRoute.verifiedOn).toBe(new Date().toISOString().slice(0, 10));
    expect(updated.request.preflight.route).toBe(false);
    expect(updated.request.preflight.fee).toBe(false);
    expect(updated.request.preflight.routeConfirmedOn).toBeUndefined();
    expect(updated.request.version).toBe(reviewed.request.version + 1);
    expect((await db.reviewFilingRoute!(input)).status).toBe("conflict");

    const client = new Client({ connectionString });
    await client.connect();
    try {
      const rows = await client.query<{ version: number; is_current: boolean }>(`
        select version, is_current from institution_filing_route
        where institution_id = (select institution_id from record_request where external_id = $1)
        order by version
      `, [initial.id]);
      expect(rows.rows).toEqual([
        { version: initial.filingRoute.version, is_current: false },
        { version: initial.filingRoute.version + 1, is_current: true },
      ]);
      const audits = await client.query<{ action: string }>(`
        select action from audit_event where action in
          ('institution_filing_route.verify', 'record_request.route_review') order by id
      `);
      expect(audits.rows.map((row) => row.action)).toEqual([
        "institution_filing_route.verify", "record_request.route_review",
      ]);
      await expect(client.query(`
        update institution_filing_route set destination = 'tampered'
        where institution_id = (select institution_id from record_request where external_id = $1)
          and version = $2
      `, [initial.id, initial.filingRoute.version])).rejects.toThrow();
    } finally {
      await client.end();
    }
  });
});
