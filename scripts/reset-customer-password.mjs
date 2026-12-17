import { createClient } from "@supabase/supabase-js";

const email = "didislmn1@gmail.com";
const userId = "9dd5e727-8618-4344-bd60-b3ac801e2735";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const password = process.env.NEW_PASSWORD;

if (!password || password.length < 10 || password.length > 128) {
  throw new Error("Password baru harus 10–128 karakter.");
}

const { data, error } = await supabase.auth.admin.getUserById(userId);

if (error) throw error;

if (data.user.email?.toLowerCase() !== email) {
  throw new Error("Identitas akun tidak cocok. Perubahan dibatalkan.");
}

console.log("Akun terverifikasi:", data.user.email);

const { error: updateError } =
  await supabase.auth.admin.updateUserById(userId, { password });

if (updateError) throw updateError;

console.log("Password berhasil diperbarui.");