"use server";

import { redirect } from "next/navigation";
import { getAdminIdentity } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error?: string };

export async function signIn(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!email || !password || email.length > 254 || password.length > 256) {
    return { error: "Masukkan email dan kata sandi yang valid." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Email atau kata sandi tidak valid." };

  try {
    const identity = await getAdminIdentity();
    if (!identity) {
      await supabase.auth.signOut();
      return { error: "Akun ini tidak memiliki akses administrator." };
    }
  } catch (error) {
    await supabase.auth.signOut();
    return {
      error:
        error instanceof Error
          ? error.message
          : "Profil administrator tidak dapat diverifikasi.",
    };
  }

  redirect("/admin");
}

export async function signOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(`Could not sign out: ${error.message}`);
  redirect("/admin/login");
}
