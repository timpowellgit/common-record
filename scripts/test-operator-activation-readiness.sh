#!/usr/bin/env bash
# Starts an isolated, disposable local PostgreSQL container. Never connects to
# Neon or accepts an externally supplied database URL.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
container="common-record-readiness-$$"
cleanup() { docker rm -f "$container" >/dev/null 2>&1 || true; }
trap cleanup EXIT

docker run --rm -d --name "$container" \
  -e POSTGRES_HOST_AUTH_METHOD=trust \
  -p 127.0.0.1::5432 postgres:15 >/dev/null
for attempt in $(seq 1 30); do
  if docker exec "$container" pg_isready -U postgres -d postgres >/dev/null 2>&1; then break; fi
  if [ "$attempt" -eq 30 ]; then echo "Scratch PostgreSQL did not start." >&2; exit 1; fi
  sleep 1
done

host_port="$(docker port "$container" 5432/tcp)"
scratch_url="postgresql://postgres@127.0.0.1:${host_port##*:}/postgres"
docker exec -i "$container" psql -v ON_ERROR_STOP=1 -U postgres -d postgres \
  < "$repo_root/db/schema.sql" >/dev/null
docker exec -i "$container" psql -v ON_ERROR_STOP=1 -U postgres -d postgres \
  < "$repo_root/db/seed.sql" >/dev/null

set +e
before="$(OPERATOR_DATABASE_URL="$scratch_url" OPERATOR_ACCESS_EMAIL=tim@commonrecord.example \
  node "$repo_root/scripts/check-operator-activation-readiness.mjs")"
before_status=$?
set -e
if [ "$before_status" -ne 1 ]; then
  echo "Expected an unmigrated database to fail readiness." >&2
  exit 1
fi
printf '%s' "$before" | node -e '
  let input = "";
  process.stdin.on("data", (chunk) => input += chunk);
  process.stdin.on("end", () => {
    const report = JSON.parse(input);
    if (report.transactionReadOnly !== true ||
        !report.migration.missingTables.includes("record_request_workflow")) process.exit(1);
  });
'

docker exec -i "$container" psql -v ON_ERROR_STOP=1 -U postgres -d postgres \
  < "$repo_root/db/migrations/0001_operator_workflow.sql" >/dev/null
CR_WORKFLOW_TEST_DB_URL="$scratch_url" \
  "$repo_root/node_modules/.bin/vitest" run tests/operator-activation-readiness.integration.test.ts

# Positive control in this disposable database only: simulate a provisioned
# staff row and freshly verified pilot routes, then confirm the checker passes.
docker exec -i "$container" psql -v ON_ERROR_STOP=1 -U postgres -d postgres >/dev/null <<'SQL'
update staff_user
set email = 'timpowelldk@gmail.com', two_factor_enabled = true
where email = 'tim@commonrecord.example';
update institution_filing_route
set verified_at = current_date, expires_at = current_date + 30
where is_current;
SQL
ready="$(OPERATOR_DATABASE_URL="$scratch_url" OPERATOR_ACCESS_EMAIL=timpowelldk@gmail.com \
  node "$repo_root/scripts/check-operator-activation-readiness.mjs")"
printf '%s' "$ready" | node -e '
  let input = "";
  process.stdin.on("data", (chunk) => input += chunk);
  process.stdin.on("end", () => {
    const report = JSON.parse(input);
    if (report.status !== "ready" || report.routes.readyCount !== 5 ||
        report.staff.authorizedRole !== true || report.staff.twoFactorRecorded !== true)
      process.exit(1);
  });
'
echo "Scratch activation readiness checks passed."
