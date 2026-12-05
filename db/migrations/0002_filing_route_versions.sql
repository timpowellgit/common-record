-- Preserve every reviewed filing route as evidence. Only retirement of the
-- current version is mutable; a new review inserts a new version instead.
-- Apply after 0001_operator_workflow.sql and before enabling route review.

begin;

create function protect_filing_route_version() returns trigger as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'filing route versions cannot be deleted';
  end if;
  if old.is_current and not new.is_current
     and (to_jsonb(old) - 'is_current') = (to_jsonb(new) - 'is_current') then
    return new;
  end if;
  raise exception 'filing route versions are immutable except for retirement';
end;
$$ language plpgsql;

create trigger institution_filing_route_preserve_versions
  before update or delete on institution_filing_route
  for each row execute function protect_filing_route_version();

commit;
