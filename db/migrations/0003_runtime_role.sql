-- Prepare a limited Worker login. Apply once after 0001 and 0002.
-- This role has no password until a private, controlled Hyperdrive cutover.
-- Do not use the Neon Console/API to create the login: those roles receive
-- neon_superuser by default. Keep the owner role for migrations and Terraform.

begin;

create role common_record_app nologin;
create role common_record_worker login password null
  nosuperuser nocreatedb nocreaterole noreplication nobypassrls;
grant common_record_app to common_record_worker;

do $$
begin
  execute format('grant connect on database %I to common_record_app', current_database());
end;
$$;
grant usage on schema public to common_record_app;

-- Only tables used by the Worker. In particular, requester identity and
-- Terraform state have no grants here. Future tables fail closed until a
-- reviewed migration grants exactly what the Worker needs.
grant select on
  staff_user, place, institution, institution_filing_route, campaign,
  campaign_institution, record_request, record_request_workflow,
  request_event, operator_note, audit_event
to common_record_app;

grant insert on
  request_event, operator_note, audit_event,
  record_request_workflow, institution_filing_route
to common_record_app;

grant update (status, filing_route_id) on record_request to common_record_app;
grant update (preflight, version, updated_at)
  on record_request_workflow to common_record_app;
grant update (is_current) on institution_filing_route to common_record_app;
-- SELECT ... FOR UPDATE OF institution needs UPDATE on one column. The Worker
-- only takes a row lock; it does not modify institution records.
grant update (updated_at) on institution to common_record_app;

grant usage on sequence
  request_event_id_seq, operator_note_id_seq, audit_event_id_seq,
  institution_filing_route_id_seq
to common_record_app;

commit;
