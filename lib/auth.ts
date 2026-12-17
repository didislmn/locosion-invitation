import "server-only";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AdminIdentity = {
  id: string;
  email: string;
  name: string;
  role: string;
};

export async function findProfile(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (error) throw new Error(`Could not load profile: ${error.message}`);
  return data;
}

export async function getAdminIdentity(): Promise<AdminIdentity | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError?.name === "AuthSessionMissingError") return null;
  if (userError) throw new Error(`Could not verify session: ${userError.message}`);
  if (!user) return null;

  const profile = await findProfile(user.id);
  if (profile?.role !== "customer" && profile?.role !== "admin") return null;

  const name =
    profile.full_name ??
    profile.name ??
    user.user_metadata?.full_name ??
    user.email ??
    "Administrator";

  return {
    id: user.id,
    email: user.email ?? "",
    name: String(name),
    role: "admin",
  };
}

export async function requireAdmin() {
  const identity = await getAdminIdentity();
  if (!identity) redirect("/admin/login");
  return identity;
}

export async function getCustomerIdentity(): Promise<AdminIdentity | null> {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error?.name === "AuthSessionMissingError") return null;
  if (error) throw new Error(`Could not verify session: ${error.message}`);
  if (!user) return null;

  const profile = await findProfile(user.id);
  if (profile?.role !== "customer" && profile?.role !== "admin") return null;
  return {
    id: user.id,
    email: user.email ?? "",
    name: String(profile.full_name ?? profile.name ?? user.email ?? "Pelanggan"),
    role: "customer",
  };
}

export async function requireCustomer() {
  const customer = await getCustomerIdentity();
  if (!customer) redirect("/account/login");
  return customer;
}
