#!/usr/bin/env node
// Read-only activation check. Never select or print requester details, notes,
// filing destinations, credentials, or the expected Access email.
import pg from 'pg';

const expectedEmail = process.env.OPERATOR_ACCESS_EMAIL?.trim();
const connectionString = process.env.OPERATOR_DATABASE_URL;
if (!expectedEmail || (!connectionString && !process.env.PGHOST)) {
  console.error('Set OPERATOR_ACCESS_EMAIL and either OPERATOR_DATABASE_URL or PGHOST; no database was contacted.');
  process.exit(2);
}

const client = new pg.Client({
  ...(connectionString ? { connectionString } : {}),
  connectionTimeoutMillis: 10_000,
});
const today = new Date().toISOString().slice(0, 10);
const campaignSlug = 'agency-nursing-2022-26-pilot';
const requiredWorkflowColumns = [
  'record_request_id', 'preflight', 'quoted_fee_cents', 'filed_on',
  'due_on', 'version', 'updated_at',
];

try {
  await client.connect();
  await client.query('BEGIN TRANSACTION READ ONLY');
  await client.query("SET LOCAL statement_timeout = '5s'");

  const { rows: [mode] } = await client.query(
    "SELECT current_setting('transaction_read_only') = 'on' AS read_only",
  );
  if (!mode.read_only) throw new Error('read-only transaction was not established');

  const { rows: [tables] } = await client.query(`
    SELECT
      to_regclass('public.staff_user') IS NOT NULL AS staff_user,
      to_regclass('public.campaign') IS NOT NULL AS campaign,
      to_regclass('public.record_request') IS NOT NULL AS record_request,
      to_regclass('public.institution_filing_route') IS NOT NULL AS institution_filing_route,
      to_regclass('public.operator_note') IS NOT NULL AS operator_note,
      to_regclass('public.record_request_workflow') IS NOT NULL AS record_request_workflow
  `);
  const missingTables = Object.entries(tables)
    .filter(([, present]) => !present)
    .map(([name]) => name);

  let missingColumns = requiredWorkflowColumns;
  let noteAppendOnly = false;
  let uncoveredRequests = null;
  let invalidWorkflowRows = null;
  let highestRequestVersion = null;
  if (tables.record_request_workflow) {
    const { rows } = await client.query(`
      SELECT attname FROM pg_attribute
      WHERE attrelid = 'public.record_request_workflow'::regclass
        AND attnum > 0 AND NOT attisdropped
    `);
    const present = new Set(rows.map((row) => row.attname));
    missingColumns = requiredWorkflowColumns.filter((column) => !present.has(column));
    if (tables.record_request && missingColumns.length === 0) {
      const { rows: [coverage] } = await client.query(`
        SELECT count(*) FILTER (WHERE w.record_request_id IS NULL)::int AS missing,
               count(*) FILTER (WHERE w.record_request_id IS NOT NULL
                 AND (w.version IS NULL OR w.version < 0 OR
                      jsonb_typeof(w.preflight) IS DISTINCT FROM 'object'))::int AS invalid,
               coalesce(max(w.version), 0)::int AS highest_version
        FROM public.record_request r
        LEFT JOIN public.record_request_workflow w ON w.record_request_id = r.id
      `);
      uncoveredRequests = coverage.missing;
      invalidWorkflowRows = coverage.invalid;
      highestRequestVersion = coverage.highest_version;
    }
  }
  if (tables.operator_note) {
    const { rows: [trigger] } = await client.query(`
      SELECT EXISTS (
        SELECT 1 FROM pg_trigger t
        JOIN pg_proc p ON p.oid = t.tgfoid
        JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE t.tgrelid = 'public.operator_note'::regclass
          AND t.tgname = 'operator_note_append_only'
          AND NOT t.tgisinternal AND t.tgenabled IN ('O', 'A')
          AND (t.tgtype & 8) <> 0 AND (t.tgtype & 16) <> 0
          AND n.nspname = 'public' AND p.proname = 'forbid_mutation'
      ) AS enabled
    `);
    noteAppendOnly = trigger.enabled;
  }
  const migrationReady = missingTables.length === 0 && missingColumns.length === 0 &&
    noteAppendOnly && uncoveredRequests === 0 && invalidWorkflowRows === 0;

  let staff = { found: false, role: null, authorizedRole: false, twoFactorRecorded: false };
  if (tables.staff_user) {
    const { rows } = await client.query(`
      SELECT role::text AS role, two_factor_enabled AS two_factor_recorded
      FROM public.staff_user WHERE email = $1
    `, [expectedEmail]);
    if (rows.length === 1) {
      staff = {
        found: true,
        role: rows[0].role,
        authorizedRole: ['operator', 'administrator'].includes(rows[0].role),
        twoFactorRecorded: rows[0].two_factor_recorded,
      };
    }
  }

  let pilot = { found: false, requestCount: 0, expectedCount: 5 };
  let routes = { readyCount: 0, totalCount: 0, blockedRequestIds: [] };
  if (tables.campaign && tables.record_request && tables.institution_filing_route) {
    const { rows: [campaign] } = await client.query(
      'SELECT id FROM public.campaign WHERE slug = $1', [campaignSlug],
    );
    pilot.found = !!campaign;
    if (campaign) {
      const { rows } = await client.query(`
        SELECT r.external_id, fr.is_current,
               fr.fee_status::text AS fee_status,
               fr.contact_status::text AS contact_status,
               fr.verified_at::text AS verified_on,
               fr.expires_at::text AS expires_on,
               length(btrim(fr.source_url)) > 0 AS has_source
        FROM public.record_request r
        JOIN public.institution_filing_route fr ON fr.id = r.filing_route_id
        WHERE r.campaign_id = $1
        ORDER BY r.external_id
      `, [campaign.id]);
      pilot.requestCount = rows.length;
      routes.totalCount = rows.length;
      routes.blockedRequestIds = rows.filter((row) => {
        const ready = row.is_current && row.fee_status === 'verified' &&
          row.contact_status === 'verified' && row.verified_on <= today &&
          today <= row.expires_on && row.has_source;
        if (ready) routes.readyCount += 1;
        return !ready;
      }).map((row) => row.external_id);
    }
  }

  await client.query('COMMIT');
  const ready = migrationReady && staff.authorizedRole && staff.twoFactorRecorded &&
    pilot.found && pilot.requestCount === pilot.expectedCount &&
    routes.readyCount === routes.totalCount;
  console.log(JSON.stringify({
    status: ready ? 'ready' : 'blocked',
    checkedAtUtc: new Date().toISOString(),
    transactionReadOnly: true,
    migration: {
      shapeReady: migrationReady,
      missingTables,
      missingColumns,
      noteAppendOnly,
      uncoveredRequests,
      invalidWorkflowRows,
      highestRequestVersion,
      exactMigrationVersionRecorded: false,
    },
    staff,
    pilot,
    routes,
  }, null, 2));
  if (!ready) process.exitCode = 1;
} catch (error) {
  try { await client.query('ROLLBACK'); } catch { /* connection may not be open */ }
  const code = typeof error?.code === 'string' && /^[A-Z0-9]{5}$/.test(error.code)
    ? ` (code ${error.code})` : '';
  console.error(`Activation readiness check failed${code}; no database values were printed.`);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
