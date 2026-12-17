import "server-only";

import { createClient, hasSupabaseConfig } from "@/lib/supabase/server";
import { createInvitationMediaSignedUrl } from "@/lib/media";

export type Row = Record<string, unknown> & { id?: string };

export function value(row: Row, ...keys: string[]) {
  for (const key of keys) {
    const item = row[key];
    if (item !== null && item !== undefined && item !== "") return item;
  }
  return null;
}

export function text(row: Row, ...keys: string[]) {
  const item = value(row, ...keys);
  return typeof item === "string" || typeof item === "number"
    ? String(item)
    : "";
}

export async function getRows(
  table: string,
  options: { limit?: number; order?: string; ascending?: boolean } = {},
) {
  const supabase = await createClient();
  let query = supabase.from(table).select("*");
  if (options.order) {
    query = query.order(options.order, {
      ascending: options.ascending ?? false,
      nullsFirst: false,
    });
  }
  if (options.limit) query = query.limit(options.limit);

  const { data, error } = await query;
  if (error) throw new Error(`Could not load ${table}: ${error.message}`);
  return (data ?? []) as Row[];
}

export async function getDashboardData() {
  const supabase = await createClient();
  const [invitations, profiles, orders, rsvps, recentOrders, recentInvitations, recentPayments] =
    await Promise.all([
      supabase.from("invitations").select("*", { count: "exact", head: true }),
      supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "customer"),
      supabase.from("orders").select("*", { count: "exact", head: true }),
      supabase.from("rsvps").select("*", { count: "exact", head: true }),
      supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(5),
      supabase
        .from("invitations")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("payments")
        .select("id, order_id, status, amount, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

  const errors = [
    invitations.error,
    profiles.error,
    orders.error,
    rsvps.error,
    recentOrders.error,
    recentInvitations.error,
    recentPayments.error,
  ].filter(Boolean);

  if (errors.length) {
    throw new Error(
      `Could not load dashboard data: ${errors.map((error) => error?.message).join("; ")}`,
    );
  }

  const recentOrderRows = (recentOrders.data ?? []) as Row[];
  const invitationIds = [...new Set(recentOrderRows.map((order) => String(order.invitation_id ?? "")).filter(Boolean))];
  const invitationOwners = invitationIds.length
    ? await supabase.from("invitations").select("id, owner_id").in("id", invitationIds)
    : { data: [], error: null };
  if (invitationOwners.error) {
    throw new Error(`Could not load recent order customers: ${invitationOwners.error.message}`);
  }
  const ownerIds = [...new Set((invitationOwners.data ?? []).map((invitation) => String(invitation.owner_id ?? "")).filter(Boolean))];
  const customerProfiles = ownerIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", ownerIds)
    : { data: [], error: null };
  if (customerProfiles.error) {
    throw new Error(`Could not load recent order customers: ${customerProfiles.error.message}`);
  }
  const ownerByInvitation = new Map(
    (invitationOwners.data ?? []).map((invitation) => [String(invitation.id), String(invitation.owner_id)]),
  );
  const nameByOwner = new Map(
    (customerProfiles.data ?? []).map((profile) => [String(profile.id), String(profile.full_name ?? "")]),
  );
  const ordersWithCustomers: Row[] = recentOrderRows.map((order): Row => ({
    ...order,
    customer_name: nameByOwner.get(ownerByInvitation.get(String(order.invitation_id)) ?? "") ?? "",
  }));

  return {
    counts: {
      invitations: invitations.count ?? 0,
      customers: profiles.count ?? 0,
      orders: orders.count ?? 0,
      rsvps: rsvps.count ?? 0,
    },
    recentOrders: ordersWithCustomers,
    recentInvitations: (recentInvitations.data ?? []) as Row[],
    recentPayments: (recentPayments.data ?? []) as Row[],
  };
}

export async function getPublicTemplates() {
  const result = await getPublicTemplateCatalog();
  if (result.error) throw new Error(`Could not load templates: ${result.error}`);
  return result.templates;
}

export async function getPublicTemplateCatalog(): Promise<{ templates: Row[]; error: string | null }> {
  if (!hasSupabaseConfig()) {
    return { templates: [], error: "Supabase public configuration is missing." };
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("templates")
    .select("*")
    .eq("is_active", true)
    .order("created_at", { ascending: false });

  if (error) return { templates: [], error: error.message };
  const templates = await Promise.all(
    (data ?? []).map(async (template) => ({
      ...template,
      preview_url: await createInvitationMediaSignedUrl(supabase, template.preview_url),
    })),
  );
  return { templates: templates as Row[], error: null };
}

export async function getPublicInvitation(slug: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("invitations")
    .select("id, slug, title, bride_name, groom_name, wedding_date, music_url, status")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (error) throw new Error(`Could not load invitation: ${error.message}`);
  if (!data) return null;

  const [gallery, events] = await Promise.all([
    supabase
      .from("gallery")
      .select("id, image_url, caption, sort_order")
      .eq("invitation_id", data.id)
      .order("sort_order", { ascending: true }),
    supabase
      .from("events")
      .select("id, title, start_at, venue_name, address, event_type")
      .eq("invitation_id", data.id)
      .order("start_at", { ascending: true }),
  ]);

  if (gallery.error) throw new Error(`Could not load invitation gallery: ${gallery.error.message}`);
  if (events.error) throw new Error(`Could not load invitation events: ${events.error.message}`);
  const [musicUrl, galleryRows] = await Promise.all([
    createInvitationMediaSignedUrl(supabase, data.music_url),
    Promise.all(
      (gallery.data ?? []).map(async (image) => ({
        ...image,
        image_url: await createInvitationMediaSignedUrl(supabase, image.image_url),
      })),
    ),
  ]);
  return {
    ...data,
    music_url: musicUrl,
    gallery: galleryRows as Row[],
    events: (events.data ?? []) as Row[],
  } as Row & { gallery: Row[]; events: Row[] };
}

export async function getPublicWishes(invitationId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wishes")
    .select("id, guest_name, message, created_at")
    .eq("invitation_id", invitationId)
    .order("created_at", { ascending: false })
    .limit(30);
  if (error) throw new Error(`Could not load guestbook: ${error.message}`);
  return (data ?? []) as Row[];
}
