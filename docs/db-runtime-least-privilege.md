# Worker database role cutover

Status: prepared in code, **not applied to production**. The current
production inventory records `neondb_owner` as the Worker connection role.
Neon assigns that default role `neon_superuser`, which is excessive for a
public-facing Worker. The SQL migration creates a limited login with no
password, so merging or deploying this code cannot switch the live database.

## Permission boundary

`common_record_worker` inherits only the grants on `common_record_app`. It can
read the tables required for approved public views and authenticated operator
routes, and perform the specific inserts and updates those routes require. It
cannot read or write `record_request_private`, administer the database, or use
the `terraform_remote_state` schema. New tables get no automatic grants.

This is defense in depth, not a substitute for Cloudflare Access, careful API
queries, secret rotation, or a payment security review. No payment tables exist
yet; a future payment migration must define its own limited access.

## Controlled activation

1. Confirm the live project, branch, database, Hyperdrive config, current
   connection role, and recoverable backup. Record a rollback owner.
2. Apply operator migrations `0001` and `0002`, then `0003`, **on an isolated
   Neon branch**. Run `db/security/runtime-role-check.sql` as the owner.
   Exercise the public queries and every operator write through a connection
   using `common_record_worker`; verify that private requester data and
   Terraform state access fail. Use synthetic data only.
3. After reviewing that evidence and current production state, apply the same
   migrations to production in order. Run the read-only role check again.
   Do not reapply an already-applied migration.
4. Set a strong, unique password for `common_record_worker` in a private SQL
   session; do not put it in a shell argument, repository file, PR, chat, or
   Terraform variable. Store it in the personally controlled 1Password vault.
   Create the login via SQL, not the Neon Console/API: Neon gives Console/API
   roles `neon_superuser` by default.
5. Prepare a new pooled connection string for this role. Update the existing
   Hyperdrive configuration only during a monitored cutover, keeping the old
   configuration available for rollback. Verify public reads, authorized
   operator reads/writes, rejected unauthorized requests, and database health.
6. Once the new role is proven in production, rotate the old owner credential
   and update its separate Terraform and migration uses. Confirm that the
   Worker no longer uses the owner connection. Keep database administration
   credentials out of the runtime and CI deploy token.

If any production check fails, restore the previous Hyperdrive connection and
investigate before retrying. Do not guess at current Neon IP restrictions or
backup coverage from the repository; verify them in the account before the
cutover.

Reference: [Neon database access guidance](https://neon.com/docs/manage/database-access).
