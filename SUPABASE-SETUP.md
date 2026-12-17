# LOCOSION Supabase setup

The application uses the existing Supabase project and existing tables. It does not create migrations, disable RLS, or use a service-role key.

## Application routes

- `/templates`: published template catalog
- `/register` and `/account`: customer self-service
- `/admin/login` and `/admin`: administrator workspace
- `/i/[slug]`: guest-facing published invitation, RSVP, and guestbook
- `/api/media`: authenticated image/audio upload endpoint

The browser and server clients use only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Never use a service-role key in the browser or a `NEXT_PUBLIC_` variable. Session cookies are refreshed in the Next.js 16 `proxy.ts`; server layouts, actions, and the media route also verify identity and role.

## Expected existing columns

No schema definition was present in the repository and the metadata endpoint returned HTTP 401. Column names below were cross-checked with zero-row field probes (no customer records were read); where a field is listed, the running application uses it directly. Do not run a duplicate migration.

| Table | Columns used |
| --- | --- |
| `profiles` | `id` (Auth user ID), `role`, `full_name`, `created_at` |
| `templates` | `id`, `name`, `description`, `price`, `preview_url`, `is_active`, `created_at` |
| `invitations` | `id`, `owner_id`, `template_id`, `title`, `slug`, `bride_name`, `groom_name`, `wedding_date`, `status`, `music_url`, `created_at` |
| `events` | `id`, `invitation_id`, `title`, `event_type`, `start_at`, `venue_name`, `address`, `created_at` |
| `gallery` | `id`, `invitation_id`, `image_url`, `caption`, `sort_order` |
| `guests` | `id`, `invitation_id`, `name`, `phone`, `invitation_token` |
| `rsvps` | `id`, `invitation_id`, `guest_name`, `attendance`, `message`, `created_at` |
| `wishes` | `id`, `invitation_id`, `guest_name`, `message`, `created_at` |
| `orders` | `id`, `invitation_id`, `order_number`, `service_type`, `amount`, `status`, `created_at` |
| `payments` | `id`, `order_id`, `amount`, `status`, `paid_at`, `created_at` |

The admin invitation editor manages guest names and phone numbers and creates a private RSVP link for each guest. Migration `20261217013000_private_rsvp_guest_links.sql` rotates missing or duplicate legacy tokens to unique UUID tokens and adds a unique index. Migration `20261217014000_admin_only_guest_access.sql` restricts guest rows—including RSVP tokens—to admins only; customers and public visitors cannot read the guest list or tokens. Existing duplicate or empty tokens are replaced; this preserves guest rows but any ambiguous old links will no longer work.

Migration 120 additionally requires `rsvps.guest_id`; that column was absent from the previously documented initial schema and its presence in the live database is unverified.

The canonical source and applied status of migrations 105 and 110 are not verified. Historical Git objects contain multiple conflicting variants, and the working migration directory does not contain either file. Do not restore or apply an arbitrary variant. Verify the Supabase migration history and live schema/policies first; migration history alone does not establish which SQL body ran. Migration 120 relies on an existing baseline policy/grant set. Confirm the schema and required grants before any rollout.

Payment status is read from `payments.status` and can only be updated through an admin-authorized server action. Payment-provider confirmation, refunds, and reconciliation still need a trusted provider webhook/server integration.

## Auth and RLS prerequisites

1. Provision the first administrator through a trusted Supabase process by assigning `profiles.role = 'admin'`. There is no public admin signup.
2. Before enabling `/register`, create a trusted Auth trigger/provisioning flow that adds a profile with `role = 'customer'`. Signup only submits a display name as Auth metadata; the client cannot choose a role. If email confirmation is enabled, customers must confirm before signing in.
3. Keep RLS enabled. Policies must allow admins the management operations used by the dashboard and limit customer reads/writes to their own profile-owned invitations, events, and gallery rows. The app relies on RLS rather than bypassing it.
4. Grant the public role the required read privileges and add RLS policies for active templates and invitations where `status = 'published'`; allow RSVP and wish inserts only for those invitations and constrain guestbook reads to approved/guest-visible content. An HTTP probe confirmed public template reads currently return `permission denied`.
5. Protect role changes: customers must not be able to update `profiles.role`. The public page selects only guest-facing invitation, event, gallery, and guestbook fields, but RLS is row-level rather than column-level. If base rows contain private data, use column grants or a guest-safe view so those columns cannot be queried through the public API.
6. Payment status is read-only in the application. Do not provide a manual browser or Server Action path for setting `paid`. Payment-provider confirmation, refunds, and reconciliation remain blocked until a provider is selected and its trusted webhook/server flow is designed.

## Migration rollout gate

The migration files currently available in the working tree are 120, 130, and 140 (`admin_only_guest_access`). The requested filename `20261217014000_fix_guest_token_visibility.sql` is not present; do not treat it as applied or available. Before staging, compare exact migration versions recorded in Supabase with reviewed source, inspect schema/policies/grants for all ten application tables and every Storage bucket, and verify that the `locosion_submit_rsvp` function owner can read `guests` and `invitations` despite admin-only guest RLS. No database state has been verified by this document.

### Staging verification checklist

1. As customer A, upload an image and audio file to A's invitation. Confirm the response and database fields contain object paths only and both files are in A's owner folder.
2. As customer B, attempt to attach A's object path to B's invitation and request a signed URL for A's file. Both operations must be denied.
3. As an admin, upload media while editing a customer-owned invitation. Confirm the resulting path uses that invitation's owner folder and the admin can manage the object.
4. As anon, verify an active template and published invitation display through short-lived signed URLs. Verify a draft invitation cannot be read and its media cannot be signed.
5. Inspect the stored database values after upload; they must not contain `http://`, `https://`, `storage/v1/object`, or a signed token. Verify that manually submitted public, signed, and external URLs are rejected.
6. Confirm there is no bucket-wide public-read policy, test RLS against every other Storage bucket, and verify signed URLs expire after the configured hour.
7. Confirm payment statuses remain read-only until a payment provider and trusted confirmation flow are selected.

## Private Storage media

The `invitation-media` bucket is intended to be private. Uploads accept JPEG, PNG, WebP, and AVIF images (maximum 8 MB) and MPEG, MP4 audio, OGG, and WAV audio (maximum 15 MB). The upload endpoint checks MIME signatures and requires an authenticated admin or the customer who owns the invitation.

Database media fields (`invitations.music_url`, `gallery.image_url`, and `templates.preview_url`) must contain only an object path, without a bucket prefix or URL, for example `{ownerId}/images/{file}` or `{ownerId}/audio/{file}`. New uploads return that path. Server Actions reject public URLs, signed URLs, external URLs, and paths owned by another user. Admin uploads attached to a customer invitation use that invitation's owner folder; template uploads use the admin's folder.

Server-rendered catalog and published-invitation pages request signed URLs from the authenticated/anonymous server-side Supabase client only, with a one-hour expiry. Published media is signed only after the published invitation/template data is loaded; draft media remains subject to authenticated owner/admin Storage RLS. Never persist a signed URL, return one from the upload endpoint, or render a database URL directly.

Before making a private bucket change, audit existing references and verify each object exists in Storage separately. Legacy public URLs and signed URLs are not converted automatically; convert only reviewed references to object paths and confirm the corresponding object. `SUPABASE-MEDIA-OBJECT-PATH-AUDIT.sql` now reports a metadata match when the SQL Editor can see the corresponding `storage.objects` row; `NOT_VISIBLE_OR_MISSING` is inconclusive if the querying role is restricted. Do not re-enable a bucket-wide public-read policy. Review all `storage.objects` grants and policies for every bucket before applying migration 120 because its table-level ACL changes are not bucket-scoped.

Use `SUPABASE-READONLY-AUDIT.sql` in the Supabase SQL Editor to collect read-only schema, migration-history, RLS, policy, privilege, function, trigger, and RSVP/guest integrity evidence. Run each SELECT separately if an optional metadata relation is unavailable. It does not apply or validate migrations; do not share raw function definitions until checking them for sensitive literals.

The application caps uploads at 8/15 MB. Migration 120 currently configures the bucket to 15 MB and a specific image/audio MIME allowlist. The previously reported live bucket allows 50 MB and includes additional video/AAC MIME types; this difference needs explicit staging approval and compatibility testing before applying that migration.

Public RSVP and wishes are validated server-side and remain governed by RLS. Add provider-side rate limiting or CAPTCHA if the public guest forms need stronger abuse protection.

Each private RSVP link has the form `/i/[slug]?token=[token]`. The guest list is only available in the authenticated admin workspace; the token itself is not rendered as a guest-list field. The `guests_invitation_token_unique_idx` database index is required to enforce uniqueness under concurrent inserts.

## Checks

```bash
npm run lint
npm test
npx tsc --noEmit
npm run build
```
