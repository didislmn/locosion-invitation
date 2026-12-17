import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";

const { buildPrivateRsvpPath, generateInvitationToken } = await import(
  new URL("../lib/guest-tokens.ts", import.meta.url).href,
);
const migrationUrl = new URL(
  "../supabase/migrations/20261217013000_private_rsvp_guest_links.sql",
  import.meta.url,
);
const accessMigrationUrl = new URL(
  "../supabase/migrations/20261217014000_admin_only_guest_access.sql",
  import.meta.url,
);

describe("private RSVP guest links", () => {
  it("generates unique opaque UUID tokens", () => {
    const tokens = Array.from({ length: 200 }, () => generateInvitationToken());

    assert.ok(tokens.every((token: string) =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token),
    ));
    assert.equal(new Set(tokens).size, tokens.length);
  });

  it("builds the private invitation URL with an encoded token", () => {
    assert.equal(
      buildPrivateRsvpPath("sample-invitation", "private token"),
      "/i/sample-invitation?token=private%20token",
    );
  });

  it("limits guest row access and token reads to admins", async () => {
    const sql = await readFile(migrationUrl, "utf8");
    const accessSql = await readFile(accessMigrationUrl, "utf8");
    const actions = await readFile(
      new URL("../app/admin/(dashboard)/actions.ts", import.meta.url),
      "utf8",
    );
    const publicPage = await readFile(
      new URL("../app/i/[slug]/page.tsx", import.meta.url),
      "utf8",
    );

    assert.match(sql, /revoke all privileges on table public\.guests from public, anon/i);
    assert.match(sql, /grant select, insert, update, delete on table public\.guests to authenticated/i);
    assert.match(sql, /create policy locosion_guests_admin_all[\s\S]*public\.locosion_is_admin\(\)/i);
    assert.doesNotMatch(sql, /create policy locosion_guests_owner_select/i);
    assert.match(sql, /create policy locosion_guests_access_guard[\s\S]*as restrictive[\s\S]*using \(public\.locosion_is_admin\(\)\)/i);
    assert.match(accessSql, /create policy locosion_guests_admin_all[\s\S]*public\.locosion_is_admin\(\)/i);
    assert.match(accessSql, /create policy locosion_guests_admin_guard[\s\S]*as restrictive[\s\S]*using \(public\.locosion_is_admin\(\)\)/i);
    assert.doesNotMatch(accessSql, /owns_invitation|owner_select/i);
    assert.match(sql, /create unique index if not exists guests_invitation_token_unique_idx/i);
    assert.match(sql, /alter column invitation_token set not null/i);
    assert.match(sql, /check \(btrim\(invitation_token::text\) <> ''\)/i);
    assert.match(actions, /export async function addInvitationGuest[\s\S]*?await requireAdmin\(\)/);
    assert.match(actions, /export async function updateInvitationGuest[\s\S]*?await requireAdmin\(\)/);
    assert.doesNotMatch(publicPage, /from\(["']guests["']\)|getRows\(["']guests["']\)/);
  });
});
