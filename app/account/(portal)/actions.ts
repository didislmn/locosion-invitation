"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCustomer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  requireInvitationMediaObjectPath,
  requireMediaOwner,
} from "@/lib/media-reference";

function field(formData: FormData, name: string, limit: number) {
  const value = String(formData.get(name) ?? "").trim();
  if (value.length > limit) throw new Error(`${name} is too long.`);
  return value;
}

function validSlug(value: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}

async function uniqueInvitationSlug(
  supabase: Awaited<ReturnType<typeof createClient>>,
  baseSlug: string,
  currentId?: string,
) {
  let candidate = baseSlug;
  let suffix = 2;

  while (true) {
    let query = supabase
      .from("invitations")
      .select("id")
      .eq("slug", candidate);

    if (currentId) query = query.neq("id", currentId);

    const { data, error } = await query.maybeSingle();
    if (error) throw new Error(`Could not check invitation slug: ${error.message}`);
    if (!data) return candidate;

    candidate = `${baseSlug}-${suffix++}`;
  }
}

async function verifyOwnership(invitationId: string, customerId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invitations")
    .select("id")
    .eq("id", invitationId)
    .eq("owner_id", customerId)
    .maybeSingle();
  if (error) throw new Error(`Could not verify invitation ownership: ${error.message}`);
  if (!data) throw new Error("Undangan tidak ditemukan pada akun Anda.");
  return supabase;
}

export async function saveCustomerInvitation(formData: FormData) {
  const customer = await requireCustomer();
  const id = field(formData, "id", 100);
  const title = field(formData, "title", 120);
  let slug = field(formData, "slug", 90).toLowerCase();
  const bride = field(formData, "bride_name", 120);
  const groom = field(formData, "groom_name", 120);
  const weddingDate = field(formData, "wedding_date", 40);
  const status = field(formData, "status", 20);
  if (!title || !bride || !groom || !validSlug(slug)) throw new Error("Lengkapi judul, nama mempelai, dan slug yang valid.");
  if (!["draft", "published", "archived"].includes(status)) throw new Error("Status undangan tidak valid.");
  const supabase = await createClient();
  slug = await uniqueInvitationSlug(supabase, slug, id || undefined);

  const musicUrl = formData.has("music_url")
    ? requireMediaOwner(
        requireInvitationMediaObjectPath(field(formData, "music_url", 1024), "Musik undangan"),
        [customer.id],
        "Musik undangan",
      )
    : id
      ? undefined
      : null;
  const payload = {
    title,
    slug,
    bride_name: bride,
    groom_name: groom,
    wedding_date: weddingDate || null,
    status,
    template_id: field(formData, "template_id", 100) || null,
    ...(musicUrl !== undefined ? { music_url: musicUrl } : {}),
  };
  if (id) {
    await verifyOwnership(id, customer.id);
    const { data, error } = await supabase.from("invitations").update(payload).eq("id", id).eq("owner_id", customer.id).select("id").maybeSingle();
    if (error) throw new Error(`Could not update invitation: ${error.message}`);
    if (!data) throw new Error("Undangan tidak ditemukan atau akses ditolak oleh RLS.");
    revalidatePath(`/account/invitations/${id}`);
    revalidatePath(`/i/${slug}`);
    return;
  }

  const { data, error } = await supabase
    .from("invitations")
    .insert({ ...payload, owner_id: customer.id, status: "draft" })
    .select("id")
    .single();
  if (error) throw new Error(`Could not create invitation: ${error.message}`);
  redirect(`/account/invitations/${String(data.id)}`);
}

export async function saveCustomerEvent(formData: FormData) {
  const customer = await requireCustomer();
  const invitationId = field(formData, "invitation_id", 100);
  if (!invitationId) throw new Error("Undangan tidak valid.");
  const supabase = await verifyOwnership(invitationId, customer.id);
  const name = field(formData, "name", 120);
  const eventDate = field(formData, "event_date", 40);
  const startTime = field(formData, "start_time", 20);
  const venue = field(formData, "venue", 180);
  const startAt = new Date(`${eventDate}T${startTime || "00:00"}`);
  if (!name || !eventDate || !venue || !Number.isFinite(startAt.valueOf())) throw new Error("Lengkapi nama acara, tanggal, dan lokasi.");

  const { error } = await supabase.from("events").insert({
    invitation_id: invitationId,
    title: name,
    event_type: field(formData, "event_type", 40) || "celebration",
    start_at: startAt.toISOString(),
    venue_name: venue,
    address: field(formData, "address", 500) || null,
  });
  if (error) throw new Error(`Could not add event: ${error.message}`);
  revalidatePath(`/account/invitations/${invitationId}`);
}

export async function addCustomerImage(formData: FormData) {
  const customer = await requireCustomer();
  const invitationId = field(formData, "invitation_id", 100);
  const imagePath = requireMediaOwner(
    requireInvitationMediaObjectPath(field(formData, "image_url", 1024), "Foto galeri"),
    [customer.id],
    "Foto galeri",
  );
  if (!invitationId || !imagePath) throw new Error("Unggah foto sebelum menambahkannya ke galeri.");
  const supabase = await verifyOwnership(invitationId, customer.id);
  const { error } = await supabase.from("gallery").insert({
    invitation_id: invitationId,
    image_url: imagePath,
    caption: field(formData, "caption", 180) || null,
  });
  if (error) throw new Error(`Could not add gallery image: ${error.message}`);
  revalidatePath(`/account/invitations/${invitationId}`);
}
