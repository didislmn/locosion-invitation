-- LOCOSION DIGITAL INVITATION
-- Stage 1 verification. Read-only.

-- A. Check actual table ACL.
SELECT
  c.relname AS table_name,
  c.relacl AS table_acl
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind IN ('r', 'p')
  AND c.relname IN (
    'profiles', 'templates', 'invitations',
    'events', 'gallery', 'guests',
    'rsvps', 'wishes', 'orders', 'payments'
  )
ORDER BY c.relname;

-- B. Check effective excessive privileges.
SELECT
  role_name,
  table_name,
  privilege_name,
  has_table_privilege(
    role_name,
    format('public.%I', table_name),
    privilege_name
  ) AS still_has_privilege
FROM (
  SELECT
    r.role_name,
    t.table_name,
    p.privilege_name
  FROM (
    VALUES ('anon'), ('authenticated'), ('service_role')
  ) AS r(role_name)
  CROSS JOIN (
    VALUES
      ('profiles'), ('templates'), ('invitations'),
      ('events'), ('gallery'), ('guests'),
      ('rsvps'), ('wishes'), ('orders'), ('payments')
  ) AS t(table_name)
  CROSS JOIN (
    VALUES
      ('MAINTAIN'), ('REFERENCES'), ('TRIGGER'), ('TRUNCATE')
  ) AS p(privilege_name)
) checks
ORDER BY table_name, role_name, privilege_name;

-- C. Check CRUD privileges are unchanged.
SELECT
  role_name,
  table_name,
  privilege_name,
  has_table_privilege(
    role_name,
    format('public.%I', table_name),
    privilege_name
  ) AS has_privilege
FROM (
  SELECT
    r.role_name,
    t.table_name,
    p.privilege_name
  FROM (
    VALUES ('anon'), ('authenticated')
  ) AS r(role_name)
  CROSS JOIN (
    VALUES
      ('profiles'), ('templates'), ('invitations'),
      ('events'), ('gallery'), ('guests'),
      ('rsvps'), ('wishes'), ('orders'), ('payments')
  ) AS t(table_name)
  CROSS JOIN (
    VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')
  ) AS p(privilege_name)
) checks
ORDER BY table_name, role_name, privilege_name;

-- D. Inspect default privileges for postgres/public.
SELECT
  defaclobjtype,
  defaclacl
FROM pg_default_acl d
JOIN pg_namespace n ON n.oid = d.defaclnamespace
JOIN pg_roles r ON r.oid = d.defaclrole
WHERE n.nspname = 'public'
  AND r.rolname = 'postgres'
  AND d.defaclobjtype = 'r';
