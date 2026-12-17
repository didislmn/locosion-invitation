import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { isInvitationMediaObjectPath } from "@/lib/media-reference";

const MEDIA_SIGNED_URL_TTL_SECONDS = 60 * 60;

export async function createInvitationMediaSignedUrl(
  supabase: SupabaseClient,
  reference: unknown,
): Promise<string | null> {
  if (reference === null || reference === undefined || reference === "") return null;
  if (!isInvitationMediaObjectPath(reference)) {
    console.error("Refusing to render a non-object-path invitation-media reference.");
    return null;
  }

  const { data, error } = await supabase.storage
    .from("invitation-media")
    .createSignedUrl(reference, MEDIA_SIGNED_URL_TTL_SECONDS);

  if (error) {
    throw new Error(`Could not create invitation media signed URL: ${error.message}`);
  }
  if (!data?.signedUrl) {
    throw new Error("Supabase did not return an invitation media signed URL.");
  }
  return data.signedUrl;
}
