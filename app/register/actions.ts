"use server";

import { redirect } from "next/navigation";
import { getCustomerIdentity } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type RegistrationState = { error?: string };

export async function registerCustomer(
  _previousState: RegistrationState,
  formData: FormData,
): Promise<RegistrationState> {
  const name = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const templateId = String(formData.get("template_id") ?? "").trim();

  if (name.length < 2 || name.length > 120 || !email || email.length > 254 || password.length < 10 || password.length > 128) {
    return { error: "Nama, email, atau kata sandi belum memenuhi ketentuan." };
  }

  console.log("[registerCustomer] passwordLength:", password.length);
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: name } },
  });
  console.log("[registerCustomer] signupResult:", { error: error?.message ?? null, hasUser: Boolean(data.user), identitiesCount: data.user?.identities?.length, hasSession: Boolean(data.session) });
  if (error) return { error: error.message };
  const destination = templateId
    ? `/account/new?template=${encodeURIComponent(templateId)}`
    : "/account";

  if (data.session) {
    let customer;
    try {
      customer = await getCustomerIdentity();
    } catch (error) {
      await supabase.auth.signOut();
      return { error: error instanceof Error ? error.message : "Profil pelanggan belum siap." };
    }
    if (customer) redirect(destination);
    await supabase.auth.signOut();
    return { error: "Akun dibuat, tetapi profil pelanggan belum tersedia. Hubungi administrator." };
  }

  redirect(`/account/login?check-email=1&next=${encodeURIComponent(destination)}`);
}
