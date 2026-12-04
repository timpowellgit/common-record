import { describe, expect, it } from "vitest";
import { editorialIdeas } from "../src/data/editorial-ideas";

describe("editorial question ideas", () => {
  it("has distinct shareable IDs and official HTTPS context links", () => {
    expect(editorialIdeas.length).toBeGreaterThanOrEqual(20);
    expect(new Set(editorialIdeas.map((idea) => idea.id)).size).toBe(editorialIdeas.length);
    for (const idea of editorialIdeas) {
      expect(idea.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(new URL(idea.sourceUrl).protocol).toBe("https:");
      expect(idea.institution.length).toBeGreaterThan(0);
      expect(idea.records.length).toBeGreaterThan(0);
      expect(idea.output.length).toBeGreaterThan(0);
    }
  });

  it("includes several Canadian records questions about Israel and Palestine", () => {
    const related = editorialIdeas.filter((idea) => idea.theme === "International affairs");
    expect(related.length).toBeGreaterThanOrEqual(4);
    expect(related.every((idea) => /Global Affairs Canada|Immigration, Refugees and Citizenship Canada/.test(idea.institution))).toBe(true);
  });
});
