"use client";

import { useActionState } from "react";
import { customerSignIn } from "./actions";

export function CustomerLoginForm({ next = "/account" }: { next?: string }) {
  const [state, action, pending] = useActionState(customerSignIn, {});
  return <form action={action} className="login-form">
    <input type="hidden" name="next" value={next} />
    <label>Email<input name="email" type="email" required maxLength={254} autoComplete="username" /></label>
    <label>Kata sandi<input name="password" type="password" required maxLength={128} autoComplete="current-password" /></label>
    {state.error && <p role="alert" className="form-error">{state.error}</p>}
    <button className="button button-dark button-wide" disabled={pending}>{pending ? "Memverifikasi…" : "Masuk ke akun"}</button>
  </form>;
}
