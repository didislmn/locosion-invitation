begin;

alter table public.guests enable row level security;
revoke all privileges on table public.guests from public, anon;
grant select, insert, update, delete on table public.guests to authenticated;

do $$
declare
  existing_policy record;
begin
  for existing_policy in
    select policyname
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'guests'
  loop
    execute format('drop policy %I on public.guests', existing_policy.policyname);
  end loop;
end;
$$;

create policy locosion_guests_admin_all
on public.guests
for all to authenticated
using (public.locosion_is_admin())
with check (public.locosion_is_admin());

create policy locosion_guests_admin_guard
on public.guests as restrictive
for all to authenticated
using (public.locosion_is_admin())
with check (public.locosion_is_admin());

commit;
