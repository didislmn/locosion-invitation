import { randomUUID } from "node:crypto";

export function generateInvitationToken() {
  return randomUUID();
}

export function buildPrivateRsvpPath(slug: string, token: string) {
  return `/i/${encodeURIComponent(slug)}?token=${encodeURIComponent(token)}`;
}
