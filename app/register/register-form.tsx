"use client";

import { useActionState } from "react";
import { registerCustomer, type RegistrationState } from "./actions";

export function RegisterForm({ templateId = "" }: { templateId?: string }) {
  const [state, action, pending] = useActionState<RegistrationState, FormData>(registerCustomer, {});
  return <form action={action} className="login-form">
    <input type="hidden" name="template_id" value={templateId} />
    <label>Nama lengkap<input name="full_name" required minLength={2} maxLength={120} autoComplete="name" /></label>
    <label>Email<input name="email" type="email" required maxLength={254} autoComplete="email" /></label>
    <label>Kata sandi (minimal 10 karakter)<input name="password" type="password" required minLength={10} maxLength={128} autoComplete="new-password" /></label>
    {state.error && <p role="alert" className="form-error">{state.error}</p>}
    <button className="button button-dark button-wide" disabled={pending}>{pending ? "Membuat akun…" : "Buat akun pelanggan"}</button>
  </form>;
}
