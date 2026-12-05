-- Read-only checks after 0003, run with the owner connection on an isolated
-- branch first. A passing check does not mean Hyperdrive has switched roles.

do $$
declare
  worker record;
begin
  select rolcanlogin, rolsuper, rolcreatedb, rolcreaterole, rolbypassrls
    into worker from pg_roles where rolname = 'common_record_worker';
  if not found or not worker.rolcanlogin or worker.rolsuper
     or worker.rolcreatedb or worker.rolcreaterole or worker.rolbypassrls then
    raise exception 'Worker login has missing or excessive role attributes';
  end if;
  if to_regrole('neon_superuser') is not null then
    if pg_has_role('common_record_worker', 'neon_superuser', 'member') then
      raise exception 'Worker login must not have neon_superuser membership';
    end if;
  end if;
  if not has_table_privilege('common_record_worker', 'campaign', 'select')
     or not has_table_privilege('common_record_worker', 'request_event', 'insert') then
    raise exception 'Worker login is missing required application grants';
  end if;
  if has_table_privilege('common_record_worker', 'record_request_private', 'select')
     or has_table_privilege('common_record_worker', 'record_request_private', 'insert')
     or has_table_privilege('common_record_worker', 'record_request_private', 'update') then
    raise exception 'Worker login can access private requester records';
  end if;
  if to_regnamespace('terraform_remote_state') is not null
     and has_schema_privilege('common_record_worker', 'terraform_remote_state', 'usage') then
    raise exception 'Worker login can access Terraform state schema';
  end if;
end;
$$;
