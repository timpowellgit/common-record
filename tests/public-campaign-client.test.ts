import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPublicCampaigns } from "../src/public/api";

const campaign = {
  slug: "agency-nursing-2022-26-pilot",
  title: "Ontario hospital private nursing agency spending, 2022-26",
  question: "How much did five Ontario hospital systems spend?",
  status: "researched",
  legislation: "FIPPA",
  recordsStart: "2022-04-01",
  recordsEnd: "2026-03-31",
  outputDescription: "A public dataset with source records.",
  dataStatus: "demo-only",
  institutionCount: 5,
  places: [{ code: "on", name: "Ontario" }],
};

afterEach(() => vi.unstubAllGlobals());

describe("fetchPublicCampaigns", () => {
  it("accepts the public database projection", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ campaigns: [campaign] }),
      { status: 200, headers: { "content-type": "application/json" } },
    )));

    expect(await fetchPublicCampaigns()).toEqual([campaign]);
    expect(fetch).toHaveBeenCalledWith("/api/campaigns", {
      headers: { accept: "application/json" },
    });
  });

  it("refuses a malformed or unavailable campaign list", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ campaigns: [{ ...campaign, institutionCount: "5" }] }),
      { status: 200, headers: { "content-type": "application/json" } },
    )));
    expect(await fetchPublicCampaigns()).toBeNull();

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 })));
    expect(await fetchPublicCampaigns()).toBeNull();
  });
});
