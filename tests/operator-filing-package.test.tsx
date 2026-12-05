import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FilingPackage } from "../src/operator/FilingPackage";
import { demoOperatorRequests } from "../src/operator/demoRequests";

const today = new Date().toISOString().slice(0, 10);

function renderPackage(isCurrent: boolean, withRoute = true) {
  const request = {
    ...demoOperatorRequests[0],
    filingRoute: withRoute ? {
      version: 1,
      instructions: null,
      sourceUrl: "https://institution.example.test/foi",
      verifiedOn: today,
      expiresOn: today,
      isCurrent,
      feeStatus: "verified",
      contactStatus: "verified",
    } : undefined,
  };
  return renderToStaticMarkup(
    <FilingPackage
      request={request}
      planRequest={undefined}
      allowPrinting={false}
      onPreflightChange={() => {}}
      onPublicUpdate={() => {}}
    />,
  );
}

describe("production filing package", () => {
  it("uses the server route and works without a bundled filing plan", () => {
    const html = renderPackage(true);
    expect(html).toContain("Server route reviewed");
    expect(html).toContain("https://institution.example.test/foi");
    expect(html).not.toContain("No filing plan draft matches");
    expect(html).not.toContain("The server route verification is missing");
    expect(html).not.toContain('disabled=""');
  });

  it("blocks route and fee confirmation when server verification is missing or stale", () => {
    for (const html of [renderPackage(false), renderPackage(true, false)]) {
      expect(html).toContain("The server route verification is missing, unverified, or expired");
      expect((html.match(/disabled=""/g) ?? []).length).toBe(2);
    }
  });
});
