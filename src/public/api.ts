import { isPublicTimelineEvent, type PublicTimelineEvent } from "../domain/timeline";

export type PublicCampaign = {
  slug: string;
  title: string;
  question: string;
  status: string;
  legislation: string;
  recordsStart: string;
  recordsEnd: string;
  outputDescription: string;
  dataStatus: string;
  institutionCount: number;
  places: { code: string; name: string }[];
};

function isPublicCampaign(value: unknown): value is PublicCampaign {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return ["slug", "title", "question", "status", "legislation", "recordsStart", "recordsEnd", "outputDescription", "dataStatus"]
    .every((key) => typeof item[key] === "string")
    && typeof item.institutionCount === "number"
    && Number.isInteger(item.institutionCount)
    && item.institutionCount >= 0
    && Array.isArray(item.places)
    && item.places.every((place: unknown) => {
      if (typeof place !== "object" || place === null) return false;
      const candidate = place as Record<string, unknown>;
      return typeof candidate.code === "string" && typeof candidate.name === "string";
    });
}

/** An unavailable or invalid API returns null; callers must label any bundled fallback. */
export async function fetchPublicCampaigns(): Promise<PublicCampaign[] | null> {
  try {
    const response = await fetch("/api/campaigns", {
      headers: { accept: "application/json" },
    });
    if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return null;
    const payload: unknown = await response.json();
    if (typeof payload !== "object" || payload === null) return null;
    const campaigns = (payload as { campaigns?: unknown }).campaigns;
    if (!Array.isArray(campaigns) || !campaigns.every(isPublicCampaign)) return null;
    return campaigns;
  } catch {
    return null;
  }
}

/**
 * Fetch the operator-approved public timeline for a campaign from the
 * production API. Returns null when the API is unreachable or serves
 * something other than JSON (for example the static GitHub Pages build),
 * so the caller can fall back to the local prototype store.
 */
export async function fetchCampaignTimeline(
  campaignSlug: string,
): Promise<PublicTimelineEvent[] | null> {
  try {
    const response = await fetch(
      `/api/campaigns/${encodeURIComponent(campaignSlug)}/timeline`,
      { headers: { accept: "application/json" } },
    );
    if (!response.ok) return null;
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) return null;
    const payload: unknown = await response.json();
    if (typeof payload !== "object" || payload === null) return null;
    const events = (payload as { events?: unknown }).events;
    if (!Array.isArray(events)) return null;
    return events.filter(isPublicTimelineEvent);
  } catch {
    return null;
  }
}
