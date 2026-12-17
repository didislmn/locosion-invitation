-- Read-only Supabase audit. Run each SELECT separately if an optional
-- Supabase metadata relation is unavailable. Do not select migration bodies.

-- 1. Confirm whether the Supabase migration history relation exists.
select
  to_regclass('supabase_migrations.schema_migrations') as migration_history_relation;

-- 2. Migration versions and names only; deliberately excludes stored SQL bodies.
select
  to_jsonb(migration_row)->>'version' as version,
  to_jsonb(migration_row)->>'name' as name
from supabase_migrations.schema_migrations as migration_row
order by to_jsonb(migration_row)->>'version';

-- 3. Columns and nullability for the ten application tables.
select
  columns.table_name,
  columns.ordinal_position,
  columns.column_name,
  columns.data_type,
  columns.udt_name,
  columns.is_nullable,
  columns.column_default,
  columns.character_maximum_length
from information_schema.columns as columns
where columns.table_schema = 'public'
  and columns.table_name in (
    'profiles', 'templates', 'invitations', 'events', 'gallery',
    'guests', 'rsvps', 'wishes', 'orders', 'payments'
  )
order by columns.table_name, columns.ordinal_position;

-- 4. Primary keys, foreign keys, unique constraints, and check constraints.
select
  relation.relname as table_name,
  constraint_info.conname as constraint_name,
  constraint_info.contype as constraint_type,
  constraint_info.convalidated as is_validated,
  pg_get_constraintdef(constraint_info.oid, true) as definition
from pg_catalog.pg_constraint as constraint_info
join pg_catalog.pg_class as relation
  on relation.oid = constraint_info.conrelid
join pg_catalog.pg_namespace as namespace
  on namespace.oid = relation.relnamespace
where namespace.nspname = 'public'
  and relation.relname in (
    'profiles', 'templates', 'invitations', 'events', 'gallery',
    'guests', 'rsvps', 'wishes', 'orders', 'payments'
  )
order by relation.relname, constraint_info.contype, constraint_info.conname;

-- 5. Indexes on application tables, including uniqueness and validity.
select
  schemaname,
  tablename,
  indexname,
  indexdef
from pg_catalog.pg_indexes
where schemaname = 'public'
  and tablename in (
    'profiles', 'templates', 'invitations', 'events', 'gallery',
    'guests', 'rsvps', 'wishes', 'orders', 'payments'
  )
order by tablename, indexname;

-- 6. RLS enabled/forced state for application tables and storage.objects.
select
  namespace.nspname as schema_name,
  relation.relname as table_name,
  relation.relrowsecurity as rls_enabled,
  relation.relforcerowsecurity as rls_forced
from pg_catalog.pg_class as relation
join pg_catalog.pg_namespace as namespace
  on namespace.oid = relation.relnamespace
where (namespace.nspname = 'public'
    and relation.relname in (
      'profiles', 'templates', 'invitations', 'events', 'gallery',
      'guests', 'rsvps', 'wishes', 'orders', 'payments'
    ))
   or (namespace.nspname = 'storage' and relation.relname = 'objects')
order by namespace.nspname, relation.relname;

-- 7. Policies on all application tables and storage.objects.
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
from pg_catalog.pg_policies
where (schemaname = 'public'
    and tablename in (
      'profiles', 'templates', 'invitations', 'events', 'gallery',
      'guests', 'rsvps', 'wishes', 'orders', 'payments'
    ))
   or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;

-- 8. Table-level grants for app tables and storage.objects.
select
  namespace.nspname as schema_name,
  relation.relname as table_name,
  case
    when privilege.grantee = 0 then 'PUBLIC'
    else grantee_role.rolname
  end as grantee,
  privilege.privilege_type,
  privilege.is_grantable
from pg_catalog.pg_class as relation
join pg_catalog.pg_namespace as namespace
  on namespace.oid = relation.relnamespace
cross join lateral pg_catalog.aclexplode(
  coalesce(relation.relacl, pg_catalog.acldefault('r', relation.relowner))
) as privilege
left join pg_catalog.pg_roles as grantee_role
  on grantee_role.oid = privilege.grantee
where (
    namespace.nspname = 'public'
    and relation.relname in (
      'profiles', 'templates', 'invitations', 'events', 'gallery',
      'guests', 'rsvps', 'wishes', 'orders', 'payments'
    )
  )
  or (namespace.nspname = 'storage' and relation.relname = 'objects')
order by namespace.nspname, relation.relname, grantee, privilege.privilege_type;

-- 9. Column-level grants for the app tables, including sensitive role/status columns.
select
  table_name,
  column_name,
  grantee,
  privilege_type,
  is_grantable
from information_schema.column_privileges
where table_schema = 'public'
  and table_name in (
    'profiles', 'templates', 'invitations', 'events', 'gallery',
    'guests', 'rsvps', 'wishes', 'orders', 'payments'
  )
  and grantee in ('PUBLIC', 'anon', 'authenticated', 'service_role')
order by table_name, column_name, grantee, privilege_type;

-- 10. Schema usage/create grants affecting application and Storage objects.
select
  namespace.nspname as schema_name,
  case
    when privilege.grantee = 0 then 'PUBLIC'
    else grantee_role.rolname
  end as grantee,
  privilege.privilege_type,
  privilege.is_grantable
from pg_catalog.pg_namespace as namespace
cross join lateral pg_catalog.aclexplode(
  coalesce(namespace.nspacl, pg_catalog.acldefault('n', namespace.nspowner))
) as privilege
left join pg_catalog.pg_roles as grantee_role
  on grantee_role.oid = privilege.grantee
where namespace.nspname in ('public', 'storage', 'auth')
order by namespace.nspname, grantee, privilege.privilege_type;

-- 11. Storage buckets, including visibility, limits, and MIME allowlists.
select
  id,
  name,
  public as is_public,
  file_size_limit,
  allowed_mime_types
from storage.buckets
order by id;

-- 12. Explicit object ACL entries for Storage roles.
select
  case
    when privilege.grantee = 0 then 'PUBLIC'
    else grantee_role.rolname
  end as grantee,
  privilege.privilege_type,
  privilege.is_grantable
from pg_catalog.pg_class as relation
join pg_catalog.pg_namespace as namespace
  on namespace.oid = relation.relnamespace
cross join lateral pg_catalog.aclexplode(
  coalesce(relation.relacl, pg_catalog.acldefault('r', relation.relowner))
) as privilege
left join pg_catalog.pg_roles as grantee_role
  on grantee_role.oid = privilege.grantee
where namespace.nspname = 'storage'
  and relation.relname = 'objects'
  and (
    privilege.grantee = 0
    or grantee_role.rolname in ('anon', 'authenticated', 'service_role')
  )
order by grantee, privilege.privilege_type;

-- 13. Storage policies with a SELECT command and public/anon role scope.
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
from pg_catalog.pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
  and cmd = 'SELECT'
  and (
    'public'::name = any(roles)
    or 'anon'::name = any(roles)
  )
order by policyname;

-- 14. RLS bypass flags and ownership for roles relevant to RPC/policies.
select
  rolname,
  rolsuper,
  rolbypassrls,
  rolcreatedb,
  rolcreaterole
from pg_catalog.pg_roles
where rolname in ('anon', 'authenticated', 'service_role', current_user)
order by rolname;

-- 15. All SECURITY DEFINER functions: owner, search_path, execute ACL, and body.
-- Inspect the returned body in the SQL Editor; redact any sensitive literals
-- before sharing results outside the authorized Supabase workspace.
select
  namespace.nspname as schema_name,
  procedure.proname as function_name,
  pg_get_function_identity_arguments(procedure.oid) as identity_arguments,
  owner_role.rolname as function_owner,
  procedure.proconfig as function_settings,
  procedure.proacl as execute_acl,
  pg_get_functiondef(procedure.oid) as function_definition
from pg_catalog.pg_proc as procedure
join pg_catalog.pg_namespace as namespace
  on namespace.oid = procedure.pronamespace
join pg_catalog.pg_roles as owner_role
  on owner_role.oid = procedure.proowner
where procedure.prosecdef
order by namespace.nspname, procedure.proname, identity_arguments;

-- 16. Explicit EXECUTE grants for SECURITY DEFINER functions.
select
  namespace.nspname as schema_name,
  procedure.proname as function_name,
  pg_get_function_identity_arguments(procedure.oid) as identity_arguments,
  case
    when privilege.grantee = 0 then 'PUBLIC'
    else grantee_role.rolname
  end as grantee,
  privilege.privilege_type,
  privilege.is_grantable
from pg_catalog.pg_proc as procedure
join pg_catalog.pg_namespace as namespace
  on namespace.oid = procedure.pronamespace
cross join lateral pg_catalog.aclexplode(
  coalesce(procedure.proacl, pg_catalog.acldefault('f', procedure.proowner))
) as privilege
left join pg_catalog.pg_roles as grantee_role
  on grantee_role.oid = privilege.grantee
where procedure.prosecdef
order by namespace.nspname, procedure.proname, identity_arguments, grantee;

-- 17. Auth triggers and their trigger-function owners/definitions.
select
  trigger_info.tgname as trigger_name,
  relation.relname as table_name,
  pg_get_triggerdef(trigger_info.oid, true) as trigger_definition,
  procedure.proname as function_name,
  owner_role.rolname as function_owner,
  procedure.prosecdef as function_is_security_definer,
  procedure.proconfig as function_settings,
  pg_get_functiondef(procedure.oid) as function_definition
from pg_catalog.pg_trigger as trigger_info
join pg_catalog.pg_class as relation
  on relation.oid = trigger_info.tgrelid
join pg_catalog.pg_namespace as table_namespace
  on table_namespace.oid = relation.relnamespace
join pg_catalog.pg_proc as procedure
  on procedure.oid = trigger_info.tgfoid
join pg_catalog.pg_roles as owner_role
  on owner_role.oid = procedure.proowner
where table_namespace.nspname = 'auth'
  and not trigger_info.tgisinternal
order by relation.relname, trigger_info.tgname;

-- 18. Profile role distribution/default, without exposing profile identities.
select
  to_jsonb(profile)->>'role' as profile_role,
  count(*) as profile_count
from public.profiles as profile
group by to_jsonb(profile)->>'role'
order by profile_role;

select
  columns.column_default as profiles_role_default
from information_schema.columns as columns
where columns.table_schema = 'public'
  and columns.table_name = 'profiles'
  and columns.column_name = 'role';

-- 19. RSVP null/duplicate counts; JSON access also reveals whether a required
-- column is absent without directly naming it in the row expression.
with rsvp_rows as (
  select to_jsonb(rsvp) as row_data
  from public.rsvps as rsvp
),
rsvp_duplicate_pairs as (
  select
    row_data->>'invitation_id' as invitation_id,
    row_data->>'guest_id' as guest_id,
    count(*) as row_count
  from rsvp_rows
  where row_data->>'invitation_id' is not null
    and row_data->>'guest_id' is not null
  group by row_data->>'invitation_id', row_data->>'guest_id'
  having count(*) > 1
)
select
  (select count(*) from rsvp_rows) as total_rsvp_rows,
  (select count(*) from rsvp_rows where row_data->>'invitation_id' is null)
    as null_invitation_id_rows,
  (select count(*) from rsvp_rows where row_data->>'guest_id' is null)
    as null_guest_id_rows,
  (select count(*) from rsvp_duplicate_pairs) as duplicate_invitation_guest_pairs,
  (select coalesce(sum(row_count), 0) from rsvp_duplicate_pairs)
    as rows_in_duplicate_pairs;

-- 20. Guest token null/empty/duplicate counts; token values are never selected.
with guest_rows as (
  select to_jsonb(guest) as row_data
  from public.guests as guest
),
duplicate_tokens as (
  select row_data->>'invitation_token' as token_value, count(*) as row_count
  from guest_rows
  where nullif(btrim(row_data->>'invitation_token'), '') is not null
  group by row_data->>'invitation_token'
  having count(*) > 1
)
select
  (select count(*) from guest_rows) as total_guest_rows,
  (select count(*) from guest_rows where row_data->>'invitation_token' is null)
    as null_token_rows,
  (select count(*) from guest_rows where btrim(coalesce(row_data->>'invitation_token', '')) = '')
    as empty_token_rows,
  (select count(*) from duplicate_tokens) as duplicate_token_values,
  (select coalesce(sum(row_count), 0) from duplicate_tokens)
    as rows_with_duplicate_tokens;

-- 21. Known auth, authorization, and LOCOSION RPC function definitions, if present.
select
  procedure.proname as function_name,
  pg_get_function_identity_arguments(procedure.oid) as identity_arguments,
  owner_role.rolname as function_owner,
  procedure.prosecdef as function_is_security_definer,
  procedure.proconfig as function_settings,
  pg_get_functiondef(procedure.oid) as function_definition
from pg_catalog.pg_proc as procedure
join pg_catalog.pg_namespace as namespace
  on namespace.oid = procedure.pronamespace
join pg_catalog.pg_roles as owner_role
  on owner_role.oid = procedure.proowner
where namespace.nspname = 'public'
  and procedure.proname in ('handle_new_user', 'is_admin', 'owns_invitation',
                            'locosion_is_admin', 'locosion_is_published_media',
                            'locosion_submit_rsvp')
order by procedure.proname, identity_arguments;
