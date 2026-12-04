import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { createDbFromConnectionString } from "../worker/db";

const connectionString = process.env.CR_CAMPAIGN_TEST_DB_URL;

describe.skipIf(!connectionString)("public campaign projection against PostgreSQL", () => {
  it("lists only campaigns with approved public events and exposes no private fields", async () => {
    const db = createDbFromConnectionString(connectionString!);
    const campaigns = await db.listPublicCampaigns();
    expect(campaigns).toHaveLength(1);
    expect(campaigns[0]).toMatchObject({
      slug: "agency-nursing-2022-26-pilot",
      status: "researched",
      institutionCount: 5,
      places: expect.arrayContaining([{ code: "on", name: "Ontario" }]),
    });
    expect(JSON.stringify(campaigns[0])).not.toMatch(/requester|filingDestination|operatorNotes/i);
    expect(await db.publicCampaign(campaigns[0].slug)).toEqual(campaigns[0]);

    const client = new Client({ connectionString });
    await client.connect();
    try {
      await client.query(`
        insert into campaign
          (slug, title, question, status, legislation, records_start, records_end,
           output_description, data_status)
        values ('unpublished-scratch', 'Internal draft', 'Private question',
                'researched', 'FIPPA', '2022-01-01', '2023-01-01',
                'Private output', 'demo-only')
      `);
      expect(await db.publicCampaign("unpublished-scratch")).toBeNull();
      expect(await db.listPublicCampaigns()).toHaveLength(1);
    } finally {
      await client.end();
    }
  });
});
