#!/usr/bin/env bash
# Disposable PostgreSQL test: real Worker queries must work as the limited
# login, while private requester records and schema changes must be denied.
set -euo pipefail

cd "$(dirname "$0")/.."
container_name="common-record-role-test-$$"
docker run --rm -d --name "$container_name" \
  -e POSTGRES_PASSWORD=local-test-only -e POSTGRES_DB=cr \
  -p 127.0.0.1::5432 -v "$PWD:/repo:ro" postgres:18 >/dev/null
trap 'docker rm -f "$container_name" >/dev/null 2>&1 || true' EXIT

for attempt in $(seq 1 30); do
  if docker exec "$container_name" pg_isready -U postgres -d cr >/dev/null 2>&1; then
    break
  fi
  if [ "$attempt" -eq 30 ]; then
    echo "PostgreSQL did not become ready" >&2
    exit 1
  fi
  sleep 1
done

for file in \
  db/schema.sql db/seed.sql \
  db/migrations/0001_operator_workflow.sql \
  db/migrations/0002_filing_route_versions.sql \
  db/migrations/0003_runtime_role.sql; do
  docker exec "$container_name" psql -X -q -v ON_ERROR_STOP=1 \
    -U postgres -d cr -f "/repo/$file" >/dev/null
done
docker exec "$container_name" psql -X -q -v ON_ERROR_STOP=1 \
  -U postgres -d cr -c 'create schema terraform_remote_state' >/dev/null
docker exec "$container_name" psql -X -q -v ON_ERROR_STOP=1 \
  -U postgres -d cr -f /repo/db/security/runtime-role-check.sql >/dev/null

if docker exec -i "$container_name" psql -X -q -v ON_ERROR_STOP=1 \
  -U postgres -d cr >/dev/null 2>&1 <<'SQL'; then
set role common_record_worker;
select * from record_request_private;
SQL
  echo "Worker could read private requester records" >&2
  exit 1
fi
if docker exec -i "$container_name" psql -X -q -v ON_ERROR_STOP=1 \
  -U postgres -d cr >/dev/null 2>&1 <<'SQL'; then
set role common_record_worker;
create table public.forbidden_test (id int);
SQL
  echo "Worker could create tables" >&2
  exit 1
fi

# This password exists only inside the disposable local container.
docker exec "$container_name" psql -X -q -v ON_ERROR_STOP=1 -U postgres -d cr \
  -c "alter role common_record_worker password 'local-test-only'" >/dev/null
port=$(docker port "$container_name" 5432 | sed -n 's/.*://p' | head -1)
test -n "$port"
test_url="postgresql://common_record_worker:local-test-only@127.0.0.1:$port/cr"
CR_WORKFLOW_TEST_DB_URL="$test_url" npx vitest run tests/worker-request-db.integration.test.ts
CR_ROUTE_REVIEW_TEST_DB_URL="$test_url" npx vitest run tests/worker-route-review-db.integration.test.ts
