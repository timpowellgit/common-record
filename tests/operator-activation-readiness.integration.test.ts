import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const scratchUrl = process.env.CR_WORKFLOW_TEST_DB_URL;
const checker = fileURLToPath(new URL("../scripts/check-operator-activation-readiness.mjs", import.meta.url));

function check(email: string) {
  const run = spawnSync(process.execPath, [checker], {
    encoding: "utf8",
    env: {
      ...process.env,
      OPERATOR_DATABASE_URL: scratchUrl,
      OPERATOR_ACCESS_EMAIL: email,
    },
  });
  expect(run.stderr).not.toContain(scratchUrl);
  expect(run.stdout).not.toContain(scratchUrl);
  expect(run.stdout).not.toContain(email);
  return { exitCode: run.status, report: JSON.parse(run.stdout) };
}

describe.skipIf(!scratchUrl)("operator activation readiness against seeded scratch PostgreSQL", () => {
  it("proves the migration shape while reporting the real Access identity and route blockers", () => {
    const { exitCode, report } = check("timpowelldk@gmail.com");
    expect(exitCode).toBe(1);
    expect(report.transactionReadOnly).toBe(true);
    expect(report.migration).toMatchObject({
      shapeReady: true,
      missingColumns: [],
      noteAppendOnly: true,
      uncoveredRequests: 0,
      invalidWorkflowRows: 0,
      highestRequestVersion: 0,
      exactMigrationVersionRecorded: false,
    });
    expect(report.staff.found).toBe(false);
    expect(report.pilot).toMatchObject({ found: true, requestCount: 5 });
    expect(report.routes).toMatchObject({ readyCount: 0, totalCount: 5 });
    expect(report.routes.blockedRequestIds).toHaveLength(5);
  });

  it("does not treat the seeded example operator as a fully verified staff account", () => {
    const { exitCode, report } = check("tim@commonrecord.example");
    expect(exitCode).toBe(1);
    expect(report.staff).toMatchObject({
      found: true,
      role: "operator",
      authorizedRole: true,
      twoFactorRecorded: false,
    });
  });
});
