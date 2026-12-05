import { describe, expect, it } from "vitest";
import { editorialIdeas } from "../src/data/editorial-ideas";

describe("editorial question ideas", () => {
  it("has distinct shareable IDs and official HTTPS context links", () => {
    expect(editorialIdeas).toHaveLength(12);
    expect(new Set(editorialIdeas.map((idea) => idea.id)).size).toBe(editorialIdeas.length);
    for (const idea of editorialIdeas) {
      expect(idea.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(new URL(idea.sourceUrl).protocol).toBe("https:");
      expect(idea.institution.length).toBeGreaterThan(0);
      expect(idea.records.length).toBeGreaterThan(0);
      expect(idea.output.length).toBeGreaterThan(0);
    }
  });

  it("includes the requested Israel and Palestine records angles", () => {
    for (const id of [
      "arms-through-us",
      "israeli-arms-procurement",
      "palestine-protest-policing-cost",
      "protester-data-retention",
      "campus-protest-rules",
      "gaza-aid-obstacles",
    ]) {
      expect(editorialIdeas.some((idea) => idea.id === id)).toBe(true);
    }
  });
});
