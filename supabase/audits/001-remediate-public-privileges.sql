-- LOCOSION DIGITAL INVITATION
-- Stage 1: Remediate excessive privileges in public schema.
-- Scope: anon and authenticated only.
-- service_role is intentionally preserved.
-- Does not modify rows, RLS policies, or CRUD privileges.

BEGIN;

-- A. Remove excessive privileges from existing application tables.
REVOKE MAINTAIN, REFERENCES, TRIGGER, TRUNCATE
ON TABLE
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
FROM anon, authenticated;

-- B. Prevent excessive privileges on future tables
-- created by postgres in the public schema.
ALTER DEFAULT PRIVILEGES
FOR ROLE postgres
IN SCHEMA public
REVOKE MAINTAIN, REFERENCES, TRIGGER, TRUNCATE
ON TABLES
FROM anon, authenticated;

COMMIT;
