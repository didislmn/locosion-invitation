begin;

do $$
declare
  missing_columns text;
  app_table text;
begin
  if not has_table_privilege('anon', 'storage.objects', 'SELECT')
    or not has_table_privilege('authenticated', 'storage.objects', 'SELECT')
    or not has_table_privilege('authenticated', 'storage.objects', 'INSERT')
    or not has_table_privilege('authenticated', 'storage.objects', 'DELETE') then
    raise exception
      'Required table-level Storage privileges must already exist for anon/authenticated; review every bucket before changing storage.objects grants';
  end if;

  if has_schema_privilege('anon', 'public', 'CREATE')
    or has_schema_privilege('authenticated', 'public', 'CREATE') then
    raise exception
      'anon/authenticated must not have CREATE on public before hardening SECURITY DEFINER search_path';
  end if;

  with required_columns(table_name, column_name) as (
    values
      ('profiles', 'id'),
      ('profiles', 'role'),
      ('templates', 'id'),
      ('templates', 'is_active'),
      ('templates', 'preview_url'),
      ('invitations', 'id'),
      ('invitations', 'owner_id'),
      ('invitations', 'status'),
      ('invitations', 'music_url'),
      ('gallery', 'id'),
      ('gallery', 'invitation_id'),
      ('gallery', 'image_url'),
      ('guests', 'id'),
      ('guests', 'invitation_id'),
      ('guests', 'name'),
      ('guests', 'invitation_token'),
      ('rsvps', 'id'),
      ('rsvps', 'invitation_id'),
      ('rsvps', 'guest_id'),
      ('rsvps', 'guest_name'),
      ('orders', 'id'),
      ('orders', 'invitation_id'),
      ('orders', 'owner_id'),
      ('payments', 'order_id')
  )
  select string_agg(format('%I.%I', required.table_name, required.column_name), ', ')
  into missing_columns
  from required_columns as required
  where not exists (
    select 1
    from pg_catalog.pg_attribute as attribute
    where attribute.attrelid = to_regclass(format('public.%I', required.table_name))
      and attribute.attname = required.column_name
      and attribute.attnum > 0
      and not attribute.attisdropped
  );

  if missing_columns is not null then
    raise exception 'Required columns for security hardening are missing: %', missing_columns;
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_index as index_info
    where index_info.indrelid = 'public.rsvps'::regclass
      and index_info.indisprimary
      and index_info.indisvalid
      and index_info.indnatts = 1
      and index_info.indnkeyatts = 1
      and pg_get_indexdef(index_info.indexrelid, 1, true) = 'id'
  ) then
    raise exception
      'Required key for RSVP diagnostics is missing: public.rsvps.id must be the non-null single-column primary key';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_class as relation
    join pg_catalog.pg_namespace as namespace
      on namespace.oid = relation.relnamespace
    join pg_catalog.pg_roles as role
      on role.oid = relation.relowner
    where namespace.nspname = 'public'
      and relation.relname = 'rsvps'
      and role.rolname = current_user
  ) and not exists (
    select 1
    from pg_catalog.pg_roles as role
    where role.rolname = current_user
      and role.rolsuper
  ) then
    raise exception
      'Migration role must own public.rsvps or be a superuser to create its unique RSVP index';
  end if;

  if not has_table_privilege(current_user, 'public.rsvps', 'INSERT')
    or not has_table_privilege(current_user, 'public.rsvps', 'SELECT')
    or not has_table_privilege(current_user, 'public.rsvps', 'UPDATE')
    or not has_table_privilege(current_user, 'public.guests', 'SELECT')
    or not has_table_privilege(current_user, 'public.invitations', 'SELECT')
    or (
      not exists (
        select 1
        from pg_catalog.pg_class as relation
        join pg_catalog.pg_namespace as namespace
          on namespace.oid = relation.relnamespace
        join pg_catalog.pg_roles as role
          on role.oid = relation.relowner
        where namespace.nspname = 'public'
          and relation.relname = 'rsvps'
          and role.rolname = current_user
          and not relation.relforcerowsecurity
      ) and not exists (
        select 1
        from pg_catalog.pg_roles as role
        where role.rolname = current_user
          and role.rolbypassrls
      )
    ) then
    raise exception
      'Migration role needs RSVP table privileges and must own public.rsvps without FORCE ROW LEVEL SECURITY or have BYPASSRLS to install the RSVP RPC safely';
  end if;

  foreach app_table in array array[
    'profiles', 'templates', 'invitations', 'events', 'gallery',
    'guests', 'rsvps', 'wishes', 'orders', 'payments'
  ]
  loop
    if to_regclass(format('public.%I', app_table)) is null then
      raise exception 'Required table public.% is missing', app_table;
    end if;
  end loop;
end;
$$;

do $$
begin
  update storage.buckets
  set
    public = false,
    file_size_limit = 15728640,
    allowed_mime_types = array[
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/avif',
      'audio/mpeg',
      'audio/mp4',
      'audio/ogg',
      'audio/wav'
    ]::text[]
  where id = 'invitation-media';

  if not found then
    raise exception 'Storage bucket invitation-media is missing';
  end if;
end;
$$;

create schema if not exists locosion_private;
revoke all on schema locosion_private from public;
grant usage on schema locosion_private to anon, authenticated;

create or replace function public.locosion_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles as profile
    where profile.id::text = (select auth.uid())::text
      and profile.role = 'admin'
  );
$$;

create or replace function public.locosion_is_published_media(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (
      select 1
      from public.templates as template
      where template.is_active is true
        and template.preview_url = object_name
        and exists (
          select 1
          from public.profiles as profile
          where profile.id::text = split_part(object_name, '/', 1)
            and profile.role = 'admin'
        )
    )
    or exists (
      select 1
      from public.invitations as invitation
      where invitation.status = 'published'
        and invitation.music_url = object_name
        and (
          invitation.owner_id::text = split_part(object_name, '/', 1)
          or (
            invitation.owner_id is null
            and exists (
              select 1
              from public.profiles as profile
              where profile.id::text = split_part(object_name, '/', 1)
                and profile.role = 'admin'
            )
          )
        )
    )
    or exists (
      select 1
      from public.gallery as image
      join public.invitations as invitation
        on invitation.id = image.invitation_id
      where invitation.status = 'published'
        and image.image_url = object_name
        and (
          invitation.owner_id::text = split_part(object_name, '/', 1)
          or (
            invitation.owner_id is null
            and exists (
              select 1
              from public.profiles as profile
              where profile.id::text = split_part(object_name, '/', 1)
                and profile.role = 'admin'
            )
          )
        )
    );
$$;

create or replace function public.locosion_is_media_referenced(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null then true
    when split_part(object_name, '/', 1) = (select auth.uid())::text
      or public.locosion_is_admin()
    then
      exists (
        select 1 from public.templates as template
        where template.preview_url = object_name
      )
      or exists (
        select 1 from public.invitations as invitation
        where invitation.music_url = object_name
      )
      or exists (
        select 1 from public.gallery as image
        where image.image_url = object_name
      )
    else true
  end;
$$;

create or replace function locosion_private.owns_invitation(invitation_ref text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.invitations as invitation
    where invitation.id::text = invitation_ref
      and invitation.owner_id::text = (select auth.uid())::text
  );
$$;

create or replace function locosion_private.is_published_invitation(invitation_ref text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.invitations as invitation
    where invitation.id::text = invitation_ref
      and invitation.status = 'published'
  );
$$;

create or replace function locosion_private.rsvp_guest_matches(
  guest_ref text,
  invitation_ref text,
  guest_display_name text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.guests as guest
    where guest.id::text = guest_ref
      and guest.invitation_id::text = invitation_ref
      and guest.name::text = guest_display_name
  );
$$;

lock table public.rsvps in share row exclusive mode;

do $$
declare
  unkeyed_row_count bigint;
  unkeyed_row_ids text;
  duplicate_pair_count bigint;
  duplicate_row_count bigint;
  duplicate_records text;
begin
  select count(*), string_agg(id::text, ',' order by id::text)
  into unkeyed_row_count, unkeyed_row_ids
  from public.rsvps
  where invitation_id is null
    or guest_id is null;

  select
    count(*),
    coalesce(sum(duplicate_pairs.row_count), 0)
  into duplicate_pair_count, duplicate_row_count
  from (
    select count(*) as row_count
    from public.rsvps
    where invitation_id is not null
      and guest_id is not null
    group by invitation_id, guest_id
    having count(*) > 1
  ) as duplicate_pairs;

  if duplicate_pair_count > 0 or unkeyed_row_count > 0 then
    select string_agg(
      format(
        'invitation_id=%s guest_id=%s rsvp_ids=[%s]',
        duplicate_group.invitation_id,
        duplicate_group.guest_id,
        array_to_string(duplicate_group.rsvp_ids, ',')
      ),
      '; ' order by duplicate_group.invitation_id, duplicate_group.guest_id
    )
    into duplicate_records
    from (
      select
        invitation_id::text as invitation_id,
        guest_id::text as guest_id,
        array_agg(id::text order by id::text) as rsvp_ids
      from public.rsvps
      where invitation_id is not null
        and guest_id is not null
      group by invitation_id, guest_id
      having count(*) > 1
    ) as duplicate_group;

    raise exception using
      errcode = '23514',
      message = format(
        'Migration 120 stopped: found %s RSVP rows with a NULL invitation_id/guest_id (rsvp_ids=[%s]) and %s duplicate (invitation_id, guest_id) pairs across %s rows (%s). No rows were removed. Reconcile these records manually before retrying.',
        unkeyed_row_count,
        coalesce(unkeyed_row_ids, ''),
        duplicate_pair_count,
        duplicate_row_count,
        coalesce(duplicate_records, '')
      );
  end if;
end;
$$;

alter table public.rsvps
  alter column invitation_id set not null,
  alter column guest_id set not null;

do $$
declare
  named_index oid;
begin
  named_index := to_regclass('public.rsvps_invitation_guest_unique_idx');
  if named_index is not null and not exists (
    select 1
    from pg_catalog.pg_index as index_info
    where index_info.indexrelid = named_index
      and index_info.indrelid = 'public.rsvps'::regclass
      and index_info.indisunique
      and index_info.indimmediate
      and index_info.indisvalid
      and index_info.indisready
      and index_info.indpred is null
      and index_info.indexprs is null
      and index_info.indnatts = 2
      and index_info.indnkeyatts = 2
      and pg_get_indexdef(index_info.indexrelid, 1, true) = 'invitation_id'
      and pg_get_indexdef(index_info.indexrelid, 2, true) = 'guest_id'
  ) then
    raise exception
      'Migration 120 stopped: public.rsvps_invitation_guest_unique_idx exists but is not a valid unique index on (invitation_id, guest_id)';
  end if;
end;
$$;

create unique index if not exists rsvps_invitation_guest_unique_idx
on public.rsvps (invitation_id, guest_id);

create or replace function public.locosion_submit_rsvp(
  invitation_ref text,
  guest_token text,
  attendance_value text,
  message_value text
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $function$
declare
  inserted_rows integer;
  attendance_to_store public.rsvps.attendance%type;
  message_to_store public.rsvps.message%type;
begin
  if invitation_ref is null
    or btrim(invitation_ref) = ''
    or guest_token is null
    or btrim(guest_token) = ''
    or length(guest_token) > 255
    or attendance_value is null
    or attendance_value not in ('attending', 'not_attending')
    or length(coalesce(message_value, '')) > 500 then
    raise exception 'Invalid RSVP submission';
  end if;

  attendance_to_store := attendance_value;
  message_to_store := nullif(btrim(message_value), '');

  insert into public.rsvps (
    invitation_id,
    guest_id,
    guest_name,
    attendance,
    message
  )
  select
    guest.invitation_id,
    guest.id,
    guest.name,
    attendance_to_store,
    message_to_store
  from public.guests as guest
  join public.invitations as invitation
    on invitation.id = guest.invitation_id
  where invitation.id::text = invitation_ref
    and invitation.status = 'published'
    and guest.id is not null
    and guest.invitation_token::text = guest_token
    and (
      select count(*)
      from public.guests as token_guest
      where token_guest.invitation_id = invitation.id
        and token_guest.invitation_token::text = guest_token
      ) = 1
    on conflict (invitation_id, guest_id)
    do update set
      guest_name = excluded.guest_name,
      attendance = excluded.attendance,
      message = excluded.message;

  get diagnostics inserted_rows = row_count;
  if inserted_rows <> 1 then
    raise exception 'Invalid RSVP submission';
  end if;

  return true;
end;
$function$;

do $$
declare
  target_function record;
  target_signature text;
begin
  if exists (select 1 from pg_catalog.pg_namespace where nspname = 'extensions')
    and (
      has_schema_privilege('anon', 'extensions', 'CREATE')
      or has_schema_privilege('authenticated', 'extensions', 'CREATE')
    ) then
    raise exception
      'anon/authenticated must not have CREATE on extensions before hardening SECURITY DEFINER search_path';
  end if;

  for target_function in
    select
      namespace.nspname as schema_name,
      procedure.proname as function_name,
      pg_get_function_identity_arguments(procedure.oid) as identity_arguments
    from pg_catalog.pg_proc as procedure
    join pg_catalog.pg_namespace as namespace
      on namespace.oid = procedure.pronamespace
    where namespace.nspname = 'public'
      and procedure.proname in ('handle_new_user', 'is_admin', 'owns_invitation')
      and procedure.prosecdef
  loop
    target_signature := format(
      '%I.%I(%s)',
      target_function.schema_name,
      target_function.function_name,
      target_function.identity_arguments
    );
    execute format(
      'ALTER FUNCTION %s SET search_path = pg_catalog, public, auth, extensions',
      target_signature
    );
    execute format(
      'REVOKE EXECUTE ON FUNCTION %s FROM PUBLIC, anon, authenticated',
      target_signature
    );

    if target_function.function_name = 'is_admin' then
      execute format(
        'GRANT EXECUTE ON FUNCTION %s TO anon, authenticated',
        target_signature
      );
    elsif target_function.function_name = 'owns_invitation' then
      execute format(
        'GRANT EXECUTE ON FUNCTION %s TO authenticated',
        target_signature
      );
    end if;
  end loop;
end;
$$;

revoke execute on function public.locosion_is_admin() from public;
revoke execute on function public.locosion_is_published_media(text) from public;
revoke execute on function public.locosion_is_media_referenced(text) from public, anon, authenticated;
revoke execute on function locosion_private.owns_invitation(text) from public;
revoke execute on function locosion_private.is_published_invitation(text) from public;
revoke execute on function locosion_private.rsvp_guest_matches(text, text, text) from public, anon, authenticated;
revoke execute on function public.locosion_submit_rsvp(text, text, text, text) from public;
grant execute on function public.locosion_is_admin() to anon, authenticated;
grant execute on function public.locosion_is_published_media(text) to anon, authenticated;
grant execute on function public.locosion_is_media_referenced(text) to authenticated;
grant execute on function locosion_private.owns_invitation(text) to authenticated;
grant execute on function locosion_private.is_published_invitation(text) to anon, authenticated;
grant execute on function public.locosion_submit_rsvp(text, text, text, text) to anon, authenticated;

alter table storage.objects enable row level security;
revoke all privileges on table storage.objects from public;
revoke insert, update, delete, references, trigger, truncate
on table storage.objects from anon;
revoke update, references, trigger, truncate
on table storage.objects from authenticated;
grant select on table storage.objects to anon, authenticated;
grant insert, delete on table storage.objects to authenticated;

drop policy if exists "Public read invitation media" on storage.objects;

drop policy if exists locosion_invitation_media_select_guard on storage.objects;
create policy locosion_invitation_media_select_guard
on storage.objects as restrictive
for select to public
using (
  bucket_id <> 'invitation-media'
  or (
    (select auth.uid()) is not null
    and split_part(name, '/', 1) = (select auth.uid())::text
  )
  or public.locosion_is_admin()
  or public.locosion_is_published_media(name)
);

drop policy if exists locosion_invitation_media_insert_guard on storage.objects;
create policy locosion_invitation_media_insert_guard
on storage.objects as restrictive
for insert to public
with check (
  bucket_id <> 'invitation-media'
  or (
    (select auth.uid()) is not null
    and (
      split_part(name, '/', 1) = (select auth.uid())::text
      or public.locosion_is_admin()
    )
  )
);

drop policy if exists locosion_invitation_media_update_guard on storage.objects;
create policy locosion_invitation_media_update_guard
on storage.objects as restrictive
for update to public
using (bucket_id <> 'invitation-media')
with check (bucket_id <> 'invitation-media');

drop policy if exists locosion_invitation_media_delete_guard on storage.objects;
create policy locosion_invitation_media_delete_guard
on storage.objects as restrictive
for delete to public
using (
  bucket_id <> 'invitation-media'
  or (
    (select auth.uid()) is not null
    and (
      split_part(name, '/', 1) = (select auth.uid())::text
      or public.locosion_is_admin()
    )
  )
);

drop policy if exists locosion_invitation_media_owner_select on storage.objects;
create policy locosion_invitation_media_owner_select
on storage.objects
for select to authenticated
using (
  bucket_id = 'invitation-media'
  and split_part(name, '/', 1) = (select auth.uid())::text
);

drop policy if exists locosion_invitation_media_admin_select on storage.objects;
create policy locosion_invitation_media_admin_select
on storage.objects
for select to authenticated
using (
  bucket_id = 'invitation-media'
  and public.locosion_is_admin()
);

drop policy if exists locosion_invitation_media_published_select on storage.objects;
create policy locosion_invitation_media_published_select
on storage.objects
for select to anon, authenticated
using (
  bucket_id = 'invitation-media'
  and public.locosion_is_published_media(name)
);

drop policy if exists locosion_invitation_media_owner_insert on storage.objects;
create policy locosion_invitation_media_owner_insert
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'invitation-media'
  and split_part(name, '/', 1) = (select auth.uid())::text
);

drop policy if exists locosion_invitation_media_admin_insert on storage.objects;
create policy locosion_invitation_media_admin_insert
on storage.objects
for insert to authenticated
with check (
  bucket_id = 'invitation-media'
  and public.locosion_is_admin()
);

drop policy if exists locosion_invitation_media_owner_delete on storage.objects;
create policy locosion_invitation_media_owner_delete
on storage.objects
for delete to authenticated
using (
  bucket_id = 'invitation-media'
  and split_part(name, '/', 1) = (select auth.uid())::text
);

drop policy if exists locosion_invitation_media_admin_delete on storage.objects;
create policy locosion_invitation_media_admin_delete
on storage.objects
for delete to authenticated
using (
  bucket_id = 'invitation-media'
  and public.locosion_is_admin()
);

do $$
declare
  app_table text;
begin
  foreach app_table in array array[
    'profiles', 'templates', 'invitations', 'events', 'gallery',
    'guests', 'rsvps', 'wishes', 'orders', 'payments'
  ]
  loop
    execute format('alter table public.%I enable row level security', app_table);
  end loop;
end;
$$;

revoke references, trigger, truncate
on table
  public.profiles,
  public.templates,
  public.invitations,
  public.events,
  public.gallery,
  public.guests,
  public.rsvps,
  public.wishes,
  public.orders,
  public.payments
from public, anon, authenticated;

do $$
declare
  old_policy record;
  column_grant record;
  grantee_sql text;
begin
  for old_policy in
    select policyname
    from pg_catalog.pg_policies
    where schemaname = 'public'
      and tablename = 'rsvps'
  loop
    execute format('drop policy %I on public.rsvps', old_policy.policyname);
  end loop;

  for column_grant in
    select
      table_name,
      grantee,
      privilege_type,
      string_agg(format('%I', column_name), ', ' order by column_name) as columns
    from information_schema.column_privileges
    where table_schema = 'public'
      and table_name in (
        'profiles', 'templates', 'invitations', 'events', 'gallery',
        'guests', 'rsvps', 'wishes', 'orders', 'payments'
      )
      and grantee in ('PUBLIC', 'anon', 'authenticated')
      and (
        privilege_type in ('REFERENCES')
        or (table_name = 'rsvps' and privilege_type = 'INSERT' and grantee in ('PUBLIC', 'anon'))
      )
    group by table_name, grantee, privilege_type
  loop
    grantee_sql := case
      when column_grant.grantee = 'PUBLIC' then 'PUBLIC'
      else quote_ident(column_grant.grantee)
    end;
    execute format(
      'revoke %s (%s) on table public.%I from %s',
      column_grant.privilege_type,
      column_grant.columns,
      column_grant.table_name,
      grantee_sql
    );
  end loop;

  for column_grant in
    select
      grantee,
      privilege_type,
      string_agg(format('%I', column_name), ', ' order by column_name) as columns
    from information_schema.column_privileges
    where table_schema = 'storage'
      and table_name = 'objects'
      and grantee in ('PUBLIC', 'anon', 'authenticated')
    group by grantee, privilege_type
  loop
    grantee_sql := case
      when column_grant.grantee = 'PUBLIC' then 'PUBLIC'
      else quote_ident(column_grant.grantee)
    end;
    execute format(
      'revoke %s (%s) on table storage.objects from %s',
      column_grant.privilege_type,
      column_grant.columns,
      grantee_sql
    );
  end loop;
end;
$$;

do $$
declare
  old_resolver record;
begin
  for old_resolver in
    select
      namespace.nspname as schema_name,
      procedure.proname as function_name,
      pg_get_function_identity_arguments(procedure.oid) as identity_arguments
    from pg_catalog.pg_proc as procedure
    join pg_catalog.pg_namespace as namespace
      on namespace.oid = procedure.pronamespace
    where namespace.nspname = 'public'
      and procedure.proname = 'locosion_resolve_guest_token'
  loop
    execute format(
      'revoke execute on function %I.%I(%s) from PUBLIC, anon, authenticated',
      old_resolver.schema_name,
      old_resolver.function_name,
      old_resolver.identity_arguments
    );
  end loop;
end;
$$;

revoke insert on table public.rsvps from public, anon;
revoke insert (invitation_id, guest_id, guest_name, attendance, message)
on table public.rsvps from public, anon;

create policy locosion_rsvps_customer_select_own
on public.rsvps
for select to authenticated
using (locosion_private.owns_invitation(invitation_id::text));

create policy locosion_rsvps_admin_all
on public.rsvps
for all to authenticated
using (public.locosion_is_admin())
with check (public.locosion_is_admin());

drop policy if exists locosion_payments_select_guard on public.payments;
create policy locosion_payments_select_guard
on public.payments as restrictive
for select to anon, authenticated
using (
  (select auth.uid()) is not null
  and (
    public.locosion_is_admin()
    or exists (
      select 1
      from public.orders as customer_order
      where customer_order.id::text = payments.order_id::text
        and (
          (
            customer_order.owner_id is not null
            and customer_order.owner_id::text = (select auth.uid())::text
            and (
              customer_order.invitation_id is null
              or locosion_private.owns_invitation(customer_order.invitation_id::text)
            )
          )
          or (
            customer_order.owner_id is null
            and customer_order.invitation_id is not null
            and locosion_private.owns_invitation(customer_order.invitation_id::text)
          )
        )
    )
  )
);

drop policy if exists locosion_payments_deny_browser_insert on public.payments;
create policy locosion_payments_deny_browser_insert
on public.payments as restrictive
for insert to anon, authenticated
with check (false);

drop policy if exists locosion_payments_deny_browser_update on public.payments;
create policy locosion_payments_deny_browser_update
on public.payments as restrictive
for update to anon, authenticated
using (false)
with check (false);

drop policy if exists locosion_payments_deny_browser_delete on public.payments;
create policy locosion_payments_deny_browser_delete
on public.payments as restrictive
for delete to anon, authenticated
using (false);

commit;
