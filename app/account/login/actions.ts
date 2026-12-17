"use server";

import { redirect } from "next/navigation";
import { getCustomerIdentity } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoginState } from "@/app/admin/login/actions";

export async function customerSignIn(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const nextPath = String(formData.get("next") ?? "/account");
  if (!email || !password || email.length > 254 || password.length > 128) {
    return { error: "Masukkan email dan kata sandi yang valid." };
  }
console.log("[registerCustomer] passwordLength:", password.length);
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
  console.error("[customerSignIn]", error.code, error.message);
  return { error: "Email atau kata sandi tidak valid." };
};

  try {
    const customer = await getCustomerIdentity();
    if (!customer) {
      await supabase.auth.signOut();
      return { error: "Akun ini tidak memiliki akses pelanggan." };
    }
  } catch (error) {
    await supabase.auth.signOut();
    return { error: error instanceof Error ? error.message : "Profil pelanggan tidak dapat diverifikasi." };
  }

  redirect(nextPath.startsWith("/account") ? nextPath : "/account");
}
