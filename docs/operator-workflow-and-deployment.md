# Operator workflow and activation

The public site, approved campaign timeline, and server-checked operator gate
are live at `commonrecord.ca`. The operator workflow is deployed but not yet
activated for staff editing because the migration and real staff identity are
still outstanding.

## Current production boundary

- Cloudflare Access protects `/api/operator`; the Worker validates its signed
  assertion and requires an operator/administrator staff row. The production
  dashboard checks `/api/operator/session` and fails closed. A live anonymous
  check redirected to Access after the deployment of PR #8.
- The event-write API requires a known staff account. The documented Access
  policy admits `timpowelldk@gmail.com`, while the seeded staff row uses the
  example address `tim@commonrecord.example`. Do not claim a successful staff
  login until an approved, matching row exists and the real sign-in is tested.
- No request is filed and no fee is paid through this product. The public
  contribution/proposal interactions are demonstrations only.

## Deployed code, pending activation

- On production hosts, `#/operator` checks `GET /api/operator/session` before
  rendering the dashboard. Missing or expired Access identity, unknown staff,
  and roles other than operator/administrator fail closed. Local development
  and GitHub Pages keep the clearly labelled demo passcode and fixtures.
- `GET /api/operator/campaigns/:slug/requests` returns the five-request staff
  projection. `PATCH /api/operator/campaigns/:slug/requests/:externalId`
  accepts a versioned draft/approved status, preflight checklist, or an
  append-only note. It rejects private fields, stale versions, and statuses
  that imply a real-world filing. The database writes an audit row in the same
  transaction and checks current route research before approval.
- The production dashboard client reads the server list and confirms edits
  before showing them. It does not fall back to local success when the server
  is unavailable. Fee/date editing and printing a letter remain disabled on
  production hosts. Printing in local/static demo uses tab-only requester
  details and is still not a filing action.
- `db/migrations/0001_operator_workflow.sql` adds durable checklist, version,
  and note immutability. It passed a fresh PostgreSQL 15 integration test but
  has **not** been applied to Neon; request-list/edit routes currently cannot
  provide a working staff workflow.

## Activation sequence and exit gate

### Read-only readiness report

Set `OPERATOR_ACCESS_EMAIL` to the exact email asserted by Cloudflare Access.
Supply the database connection through `OPERATOR_DATABASE_URL` or the standard
`PGHOST`, `PGDATABASE`, `PGUSER`, and `PGPASSWORD` environment variables from
your secret manager. Do not put a connection string on the command line or in
this repository. Then run:

```bash
node scripts/check-operator-activation-readiness.mjs
```

The checker opens a read-only transaction and reports only schema presence,
workflow row coverage, the expected staff account's role and recorded 2FA flag,
the five pilot request count, and which public request IDs have stale or
unverified filing routes. It does not select requester details or note text,
print the email or connection string, apply a migration, or change staff/route
records. Exit `0` means the database checks passed, `1` means blocked or a
database check failed, and `2` means required configuration is missing.

The schema check proves the expected shape of migration `0001`, not its exact
provenance: there is no migration ledger yet. The recorded 2FA flag does not
prove a live Cloudflare Access MFA policy or a successful staff session. Keep
the backup, authorized/unauthorized session tests, cross-browser edit test,
and isolated restore drill below as separate manual gates.

To repeat the check against a disposable local PostgreSQL 15 database before
any live activation, install dependencies and run
`scripts/test-operator-activation-readiness.sh`. It starts its own loopback-only
container, asserts that the unmigrated seed fails, applies `0001` only there,
runs the focused integration tests, and removes the container afterward.

1. Review the additive migration and make a recoverable production backup or
   approved restore point. Apply it through an approved, logged change, then
   verify the five requests and existing public timeline are unchanged.
2. Provision the real Access email as a staff account with the least
   appropriate role. Do not change Access policy or production staff records
   implicitly as part of a code deploy.
3. Merge the reviewed code to `main`. The deploy workflow publishes it
   automatically and runs a production smoke test; no browser approval is
   required.
   Verify one authorized session, missing/expired Access, an unknown staff
   identity, a private-field rejection, a version conflict, and a confirmed
   note/checklist edit visible in another browser.
4. Run the read-only recovery check, then a separately approved isolated Neon
   branch restore drill using [the recovery runbook](database-recovery.md).
   Confirm audit, public/private separation, and rollback before declaring
   the workflow operational.

File storage, evidence attachments, server-generated letters, durable private
requester details, real filing, and payments remain separate later steps. The
five official routes and fees must be re-verified before any submission.
