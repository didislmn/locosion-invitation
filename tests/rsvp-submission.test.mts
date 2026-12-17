import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
const { submitRsvpWithRpc } = await import(
  new URL("../lib/rsvp-submission.ts", import.meta.url).href,
);

type RsvpRpcParameters = {
  invitation_ref: string;
  guest_token: string;
  attendance_value: "attending" | "not_attending";
  message_value: string;
};

const invitationId = "invitation-a";
const guestId = "guest-a";
const guestToken = "private-token-a";
const migrationUrl = new URL(
  "../supabase/migrations/20261217012000_harden_live_supabase_policies.sql",
  import.meta.url,
);

function createRsvpRpc() {
  const rows = new Map<string, RsvpRpcParameters & { guest_id: string }>();
  const requests: RsvpRpcParameters[] = [];

  const invoke = async (parameters: RsvpRpcParameters) => {
    requests.push(parameters);
    if (
      parameters.invitation_ref !== invitationId ||
      parameters.guest_token !== guestToken
    ) {
      return { data: null, error: new Error("Invalid RSVP token") };
    }

    const key = `${parameters.invitation_ref}:${guestId}`;
    rows.set(key, { ...parameters, guest_id: guestId });
    return { data: true, error: null };
  };

  return { invoke, rows, requests };
}

function parameters(
  attendance_value: RsvpRpcParameters["attendance_value"],
): RsvpRpcParameters {
  return {
    invitation_ref: invitationId,
    guest_token: guestToken,
    attendance_value,
    message_value: "",
  };
}

describe("RSVP RPC submission contract", () => {
  it("creates the first response for a token-bound guest", async () => {
    const rpc = createRsvpRpc();

    assert.equal(await submitRsvpWithRpc(rpc.invoke, parameters("attending")), true);
    assert.equal(rpc.rows.size, 1);
    assert.equal([...rpc.rows.values()][0].guest_id, guestId);
    assert.equal("guest_id" in rpc.requests[0], false);
  });

  it("updates the existing response when the same token is resubmitted", async () => {
    const rpc = createRsvpRpc();

    await submitRsvpWithRpc(rpc.invoke, parameters("attending"));
    assert.equal(
      await submitRsvpWithRpc(rpc.invoke, {
        ...parameters("not_attending"),
        message_value: "Perubahan rencana",
      }),
      true,
    );

    assert.equal(rpc.rows.size, 1);
    assert.equal([...rpc.rows.values()][0].attendance_value, "not_attending");
    assert.equal([...rpc.rows.values()][0].message_value, "Perubahan rencana");
  });

  it("does not report success for a token that does not match the invitation", async () => {
    const rpc = createRsvpRpc();

    assert.equal(
      await submitRsvpWithRpc(rpc.invoke, {
        ...parameters("attending"),
        guest_token: "invalid-token",
      }),
      false,
    );
    assert.equal(rpc.rows.size, 0);
  });

  it("dispatches simultaneous submissions for the same guest/invitation pair", async () => {
    const rpc = createRsvpRpc();

    const results = await Promise.all([
      submitRsvpWithRpc(rpc.invoke, parameters("attending")),
      submitRsvpWithRpc(rpc.invoke, parameters("not_attending")),
    ]);

    assert.deepEqual(results, [true, true]);
    assert.equal(rpc.requests.length, 2);
    assert.equal(rpc.rows.size, 1);
  });

  it("keeps database uniqueness, duplicate diagnostics, and atomic conflict update in the migration", async () => {
    const sql = await readFile(migrationUrl, "utf8");

    assert.match(
      sql,
      /create unique index if not exists rsvps_invitation_guest_unique_idx\s+on public\.rsvps \(invitation_id, guest_id\)/i,
    );
    assert.match(
      sql,
      /duplicate_pair_count[\s\S]*duplicate_row_count[\s\S]*rsvp_ids/i,
    );
    assert.match(sql, /unkeyed_row_count[\s\S]*unkeyed_row_ids/i);
    assert.match(
      sql,
      /alter column invitation_id set not null,[\s\S]*alter column guest_id set not null/i,
    );
    assert.match(sql, /role\.rolsuper/i);
    assert.match(sql, /index_info\.indimmediate/i);
    assert.match(
      sql,
      /on conflict \(invitation_id, guest_id\)\s+do update set[\s\S]*attendance = excluded\.attendance[\s\S]*message = excluded\.message/i,
    );
    assert.match(sql, /lock table public\.rsvps in share row exclusive mode/i);
    assert.match(
      sql,
      /invitation\.status = 'published'[\s\S]*guest\.id is not null[\s\S]*guest\.invitation_token::text = guest_token/i,
    );
    assert.match(sql, /guest\.id,\s+guest\.name/i);
  });
});
