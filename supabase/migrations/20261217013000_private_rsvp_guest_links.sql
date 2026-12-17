begin;

lock table public.guests in share row exclusive mode;

do $$
declare
  token_type text;
  token_length integer;
begin
  select data_type, character_maximum_length
  into token_type, token_length
  from information_schema.columns
  where table_schema = 'public'
    and table_name = 'guests'
    and column_name = 'invitation_token';

  if token_type is null then
    raise exception 'Migration 130 stopped: public.guests.invitation_token is missing';
  end if;

  if token_type not in ('uuid', 'text', 'character varying') then
    raise exception 'Migration 130 stopped: unsupported invitation_token type %', token_type;
  end if;
  if token_type = 'character varying' and token_length < 36 then
    raise exception 'Migration 130 stopped: invitation_token must allow at least 36 characters';
  end if;

  if token_type = 'uuid' then
    execute $statement$
      with ranked_tokens as (
        select
          ctid,
          row_number() over (
            partition by invitation_token::text
            order by id::text
          ) as token_rank
        from public.guests
        where invitation_token is not null
          and btrim(invitation_token::text) <> ''
      ),
      rows_to_rotate as (
        select ctid from ranked_tokens where token_rank > 1
        union
        select ctid
        from public.guests
        where invitation_token is null
          or btrim(invitation_token::text) = ''
      )
      update public.guests as guest
      set invitation_token = gen_random_uuid()
      where guest.ctid in (select ctid from rows_to_rotate)
    $statement$;
  else
    execute $statement$
      with ranked_tokens as (
        select
          ctid,
          row_number() over (
            partition by invitation_token::text
            order by id::text
          ) as token_rank
        from public.guests
        where invitation_token is not null
          and btrim(invitation_token::text) <> ''
      ),
      rows_to_rotate as (
        select ctid from ranked_tokens where token_rank > 1
        union
        select ctid
        from public.guests
        where invitation_token is null
          or btrim(invitation_token::text) = ''
      )
      update public.guests as guest
      set invitation_token = gen_random_uuid()::text
      where guest.ctid in (select ctid from rows_to_rotate)
    $statement$;
  end if;
end;
$$;

do $$
declare
  token_index oid;
begin
  token_index := to_regclass('public.guests_invitation_token_unique_idx');
  if token_index is not null and not exists (
    select 1
    from pg_catalog.pg_index as index_info
    where index_info.indexrelid = token_index
      and index_info.indrelid = 'public.guests'::regclass
      and index_info.indisunique
      and index_info.indimmediate
      and index_info.indisvalid
      and index_info.indisready
      and index_info.indpred is null
      and index_info.indexprs is null
      and index_info.indnatts = 1
      and index_info.indnkeyatts = 1
      and pg_get_indexdef(index_info.indexrelid, 1, true) = 'invitation_token'
  ) then
    raise exception
      'Migration 130 stopped: guests_invitation_token_unique_idx exists but is not a valid unique index on invitation_token';
  end if;
end;
$$;

create unique index if not exists guests_invitation_token_unique_idx
on public.guests (invitation_token);

alter table public.guests
  alter column invitation_token set not null;

do $$
declare
  existing_constraint record;
begin
  select constraint_info.contype, constraint_info.convalidated,
    pg_get_constraintdef(constraint_info.oid) as definition
  into existing_constraint
  from pg_catalog.pg_constraint as constraint_info
  where constraint_info.conrelid = 'public.guests'::regclass
    and constraint_info.conname = 'guests_invitation_token_nonempty';

  if found then
    if existing_constraint.contype <> 'c'
      or not existing_constraint.convalidated
      or position('btrim' in lower(existing_constraint.definition)) = 0
      or position('invitation_token' in lower(existing_constraint.definition)) = 0
      or position('<>' in existing_constraint.definition) = 0 then
      raise exception
        'Migration 130 stopped: guests_invitation_token_nonempty exists but does not enforce a validated non-empty token';
    end if;
  else
    alter table public.guests
      add constraint guests_invitation_token_nonempty
      check (btrim(invitation_token::text) <> '');
  end if;
end;
$$;

alter table public.guests enable row level security;
revoke all privileges on table public.guests from public, anon;
grant select, insert, update, delete on table public.guests to authenticated;

do $$
declare
  guests_sequence text;
begin
  guests_sequence := pg_get_serial_sequence('public.guests', 'id');
  if guests_sequence is not null then
    execute format(
      'grant usage, select on sequence %s to authenticated',
      guests_sequence
    );
  end if;
end;
$$;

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

create policy locosion_guests_access_guard
on public.guests as restrictive
for all to authenticated
using (public.locosion_is_admin())
with check (public.locosion_is_admin());

commit;
