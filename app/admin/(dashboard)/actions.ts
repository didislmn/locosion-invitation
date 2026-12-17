"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { generateInvitationToken } from "@/lib/guest-tokens";
import {
  requireInvitationMediaObjectPath,
  requireMediaOwner,
} from "@/lib/media-reference";

function field(formData: FormData, name: string, maxLength: number) {
  const value = String(formData.get(name) ?? "").trim();
  if (value.length > maxLength) throw new Error(`${name} is too long.`);
  return value;
}

function validSlug(slug: string) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}
function createTemplateSlug(name: string) {
  return (
    name
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 100) || "template"
  );
}
export async function saveInvitation(formData: FormData) {
  const admin = await requireAdmin();
  const id = field(formData, "id", 100);
  const slug = field(formData, "slug", 90).toLowerCase();
  const title = field(formData, "title", 120);
  const brideName = field(formData, "bride_name", 120);
  const groomName = field(formData, "groom_name", 120);
  const weddingDate = field(formData, "wedding_date", 40);
  const status = field(formData, "status", 20);

  if (!validSlug(slug)) throw new Error("Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.");
  if (!title || !brideName || !groomName) throw new Error("Lengkapi judul dan nama kedua mempelai.");
  if (!["draft", "published", "archived"].includes(status)) throw new Error("Status undangan tidak valid.");

  const customerId = field(formData, "customer_id", 100);
  const supabase = await createClient();
  let ownerId = admin.id;
  if (id) {
    const { data: invitation, error } = await supabase
      .from("invitations")
      .select("id, owner_id")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(`Could not load invitation owner: ${error.message}`);
    if (!invitation) throw new Error("Undangan tidak ditemukan.");
    ownerId = typeof invitation.owner_id === "string" ? invitation.owner_id : admin.id;
  } else if (customerId) {
    const { data: customer, error } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", customerId)
      .maybeSingle();
    if (error) throw new Error(`Could not verify customer: ${error.message}`);
    if (!customer || customer.role !== "customer") throw new Error("Pelanggan tidak valid.");
    ownerId = customer.id;
  }

  const musicUrl = formData.has("music_url")
    ? requireMediaOwner(
        requireInvitationMediaObjectPath(field(formData, "music_url", 1024), "Musik undangan"),
      [ownerId],
        "Musik undangan",
      )
    : id
      ? undefined
      : null;
  const payload = {
    title,
    slug,
    bride_name: brideName,
    groom_name: groomName,
    wedding_date: weddingDate || null,
    status,
    template_id: field(formData, "template_id", 100) || null,
    ...(musicUrl !== undefined ? { music_url: musicUrl } : {}),
  };
  const result = id
    ? await supabase.from("invitations").update(payload).eq("id", id).select("id").maybeSingle()
    : await supabase.from("invitations").insert({ ...payload, owner_id: ownerId }).select("id").single();

  if (result.error) throw new Error(`Could not save invitation: ${result.error.message}`);
  if (!result.data) throw new Error("Undangan tidak ditemukan atau akses ditolak oleh RLS.");
  revalidatePath("/admin");
  revalidatePath("/admin/invitations");
  revalidatePath(`/i/${slug}`);
  if (!id && result.data) redirect(`/admin/invitations/${String(result.data.id)}`);
}

export async function saveEvent(formData: FormData) {
  await requireAdmin();
  const invitationId = field(formData, "invitation_id", 100);
  const name = field(formData, "name", 120);
  const eventDate = field(formData, "event_date", 40);
  const startTime = field(formData, "start_time", 20);
  const venue = field(formData, "venue", 180);
  const address = field(formData, "address", 500);
  const eventType = field(formData, "event_type", 40);

  if (!invitationId || !name || !eventDate || !venue) {
    throw new Error("Lengkapi jenis acara, tanggal, dan lokasi.");
  }
  const startAt = new Date(`${eventDate}T${startTime || "00:00"}`);
  if (!Number.isFinite(startAt.valueOf())) throw new Error("Tanggal acara tidak valid.");

  const supabase = await createClient();
  const { error } = await supabase.from("events").insert({
    invitation_id: invitationId,
    title: name,
    event_type: eventType || "celebration",
    start_at: startAt.toISOString(),
    venue_name: venue,
    address: address || null,
  });
  if (error) throw new Error(`Could not save event: ${error.message}`);
  revalidatePath(`/admin/invitations/${invitationId}`);
}

export async function addGalleryImage(formData: FormData) {
  const admin = await requireAdmin();
  const invitationId = field(formData, "invitation_id", 100);
  const imagePath = requireInvitationMediaObjectPath(field(formData, "image_url", 1024), "Foto galeri");
  const caption = field(formData, "caption", 180);
  if (!invitationId || !imagePath) throw new Error("Unggah foto sebelum menambahkannya ke galeri.");

  const supabase = await createClient();
  const { data: invitation, error: invitationError } = await supabase
    .from("invitations")
    .select("id, owner_id")
    .eq("id", invitationId)
    .maybeSingle();
  if (invitationError) throw new Error(`Could not verify invitation: ${invitationError.message}`);
  if (!invitation) throw new Error("Undangan tidak ditemukan.");
  requireMediaOwner(
    imagePath,
    [typeof invitation.owner_id === "string" ? invitation.owner_id : admin.id],
    "Foto galeri",
  );
  const { error } = await supabase.from("gallery").insert({
    invitation_id: invitationId,
    image_url: imagePath,
    caption: caption || null,
  });
  if (error) throw new Error(`Could not add gallery image: ${error.message}`);
  revalidatePath(`/admin/invitations/${invitationId}`);
}

export async function addInvitationGuest(formData: FormData) {
  await requireAdmin();
  const invitationId = field(formData, "invitation_id", 100);
  const name = field(formData, "guest_name", 120);
  const phone = field(formData, "phone", 40);
  if (!invitationId || !name) throw new Error("ID undangan dan nama tamu wajib diisi.");

  const supabase = await createClient();
  const { data: invitation, error: invitationError } = await supabase
    .from("invitations")
    .select("id")
    .eq("id", invitationId)
    .maybeSingle();
  if (invitationError) throw new Error(`Could not verify invitation: ${invitationError.message}`);
  if (!invitation) throw new Error("Undangan tidak ditemukan atau akses ditolak oleh RLS.");

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { error } = await supabase.from("guests").insert({
      invitation_id: invitationId,
      name,
      phone: phone || null,
      invitation_token: generateInvitationToken(),
    });
    if (!error) {
      revalidatePath(`/admin/invitations/${invitationId}`);
      return;
    }
    if (error.code !== "23505" || attempt === 2) {
      throw new Error(`Could not add guest: ${error.message}`);
    }
  }
}

export async function updateInvitationGuest(formData: FormData) {
  await requireAdmin();
  const invitationId = field(formData, "invitation_id", 100);
  const guestId = field(formData, "guest_id", 100);
  const name = field(formData, "guest_name", 120);
  const phone = field(formData, "phone", 40);
  if (!invitationId || !guestId || !name) throw new Error("Data tamu tidak lengkap.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("guests")
    .update({ name, phone: phone || null })
    .eq("id", guestId)
    .eq("invitation_id", invitationId)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`Could not update guest: ${error.message}`);
  if (!data) throw new Error("Tamu tidak ditemukan atau akses ditolak oleh RLS.");
  revalidatePath(`/admin/invitations/${invitationId}`);
}

export async function saveTemplate(formData: FormData) {
  await requireAdmin();

  const id = field(formData, "id", 100);
  const name = field(formData, "name", 120);
  const previewPath = formData.has("preview_url")
    ? requireInvitationMediaObjectPath(field(formData, "preview_url", 1024), "Preview template")
    : id
      ? undefined
      : null;
  const description = field(formData, "description", 500);
  const price = Number(field(formData, "price", 20));
  const isActive = formData.get("is_active") === "on";

  if (!name || !Number.isFinite(price) || price < 0) {
    throw new Error("Nama dan harga template harus valid.");
  }

  const supabase = await createClient();

  if (previewPath) {
    const mediaOwnerId = previewPath.split("/", 1)[0];
    const { data: mediaOwner, error } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", mediaOwnerId)
      .eq("role", "admin")
      .maybeSingle();

    if (error) throw new Error(`Could not verify template media owner: ${error.message}`);
    if (!mediaOwner) throw new Error("Preview template harus berasal dari unggahan admin.");
  }

  const payload = {
    name,
    ...(previewPath !== undefined ? { preview_url: previewPath } : {}),
    description: description || null,
    price,
    is_active: isActive,
  };

  let result;

  if (id) {
    result = await supabase
      .from("templates")
      .update(payload)
      .eq("id", id)
      .select("id")
      .maybeSingle();
  } else {
    const baseSlug = createTemplateSlug(name);
    let slug = baseSlug;
    let suffix = 2;

    while (true) {
      const { data: existing, error: checkError } = await supabase
        .from("templates")
        .select("id")
        .eq("slug", slug)
        .maybeSingle();

      if (checkError) {
        throw new Error(`Could not check template slug: ${checkError.message}`);
      }

      if (!existing) break;

      const ending = `-${suffix}`;
      slug = `${baseSlug.slice(0, 100 - ending.length)}${ending}`;
      suffix++;

      if (suffix > 10000) {
        throw new Error("Tidak dapat membuat slug unik untuk template.");
      }
    }

    result = await supabase
      .from("templates")
      .insert({ ...payload, slug });
  }

  if (result.error) {
    throw new Error(`Could not save template: ${result.error.message}`);
  }

  if (id && !result.data) {
    throw new Error("Template tidak ditemukan atau akses ditolak oleh RLS.");
  }

  revalidatePath("/admin/templates");
  revalidatePath("/templates");
}
export async function addGiftAccount(formData: FormData) {
  await requireAdmin();

  const invitationId = field(formData, "invitation_id", 100);
  const bankName = field(formData, "bank_name", 80);
  const accountNumber = field(formData, "account_number", 40);
  const accountHolder = field(formData, "account_holder", 120);

  if (!invitationId || !bankName || !accountNumber || !accountHolder) {
    throw new Error("Lengkapi semua informasi rekening.");
  }

  const supabase = await createClient();
  const { error } = await supabase.from("gift_accounts").insert({
    invitation_id: invitationId,
    bank_name: bankName,
    account_number: accountNumber,
    account_holder: accountHolder,
  });

  if (error) throw new Error(`Gagal menambahkan rekening: ${error.message}`);
  revalidatePath(`/admin/invitations/${invitationId}`);
  revalidatePath(`/i/${field(formData, "slug", 90)}`);
}

export async function updateGiftAccount(formData: FormData) {
  await requireAdmin();

  const invitationId = field(formData, "invitation_id", 100);
  const accountId = field(formData, "account_id", 100);
  const bankName = field(formData, "bank_name", 80);
  const accountNumber = field(formData, "account_number", 40);
  const accountHolder = field(formData, "account_holder", 120);

  if (!invitationId || !accountId || !bankName || !accountNumber || !accountHolder) {
    throw new Error("Lengkapi semua informasi rekening.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gift_accounts")
    .update({ bank_name: bankName, account_number: accountNumber, account_holder: accountHolder })
    .eq("id", accountId)
    .eq("invitation_id", invitationId)
    .select("id")
    .maybeSingle();

  if (error) throw new Error(`Gagal mengubah rekening: ${error.message}`);
  if (!data) throw new Error("Rekening tidak ditemukan.");
  revalidatePath(`/admin/invitations/${invitationId}`);
}

export async function deleteGiftAccount(formData: FormData) {
  await requireAdmin();

  const invitationId = field(formData, "invitation_id", 100);
  const accountId = field(formData, "account_id", 100);

  if (!invitationId || !accountId) throw new Error("Data rekening tidak lengkap.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gift_accounts")
    .delete()
    .eq("id", accountId)
    .eq("invitation_id", invitationId)
    .select("id")
    .maybeSingle();

  if (error) throw new Error(`Gagal menghapus rekening: ${error.message}`);
  if (!data) throw new Error("Rekening tidak ditemukan.");
  revalidatePath(`/admin/invitations/${invitationId}`);
}
