"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isRsvpAttendance, submitRsvpWithRpc } from "@/lib/rsvp-submission";

export type GuestActionState = { error?: string; success?: string };

function clean(value: FormDataEntryValue | null, maxLength: number) {
  return String(value ?? "").trim().slice(0, maxLength);
}

export async function submitRsvp(
  _previousState: GuestActionState,
  formData: FormData,
): Promise<GuestActionState> {
  const slug = clean(formData.get("slug"), 90);
  const guestToken = clean(formData.get("invitation_token"), 36);
  const attendance = clean(formData.get("attendance"), 20);
  const partySizeRaw = clean(formData.get("party_size"), 2);
  const message = clean(formData.get("message"), 500);

  const uuidPattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  const partySize = Number(partySizeRaw);

  if (
    !slug ||
    !uuidPattern.test(guestToken) ||
    !isRsvpAttendance(attendance) ||
    !Number.isInteger(partySize) ||
    partySize < 1 ||
    partySize > 20
  ) {
    return { error: "Periksa tautan dan data konfirmasi kehadiran Anda." };
  }

  const supabase = await createClient();

  const submitted = await submitRsvpWithRpc(
    async (parameters) =>
      await supabase.rpc("locosion_submit_rsvp", parameters),
    {
      p_invitation_slug: slug,
      p_guest_token: guestToken,
      p_attendance: attendance,
      p_party_size: partySize,
      p_message: message,
    },
  );

  if (!submitted) {
    return {
      error: "Tautan RSVP tidak valid atau konfirmasi gagal disimpan.",
    };
  }

  revalidatePath(`/i/${slug}`);
  revalidatePath("/admin");

  return {
    success: "Terima kasih. Konfirmasi kehadiran berhasil disimpan atau diperbarui.",
  };
}

export async function submitWish(
  _previousState: GuestActionState,
  formData: FormData,
): Promise<GuestActionState> {
  const invitationId = clean(formData.get("invitation_id"), 100);
  const guestName = clean(formData.get("guest_name"), 120);
  const message = clean(formData.get("message"), 500);

  if (!invitationId || !guestName || message.length < 2) {
    return { error: "Isi nama dan ucapan (minimal 2 karakter)." };
  }

  const supabase = await createClient();

  const { data: invitation, error: lookupError } = await supabase
    .from("invitations")
    .select("id")
    .eq("id", invitationId)
    .eq("status", "published")
    .maybeSingle();

  if (lookupError) {
    return { error: `Verifikasi undangan gagal: ${lookupError.message}` };
  }

  if (!invitation) {
    return { error: "Buku tamu untuk undangan ini tidak tersedia." };
  }

  const { error } = await supabase.from("wishes").insert({
    invitation_id: invitationId,
    guest_name: guestName,
    message,
  });

  if (error) {
    return { error: `Ucapan tidak dapat dikirim: ${error.message}` };
  }

  revalidatePath(`/i/${clean(formData.get("slug"), 90)}`);

  return { success: "Ucapan Anda telah dibagikan. Terima kasih!" };
}
