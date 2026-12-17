"use client";

import { useActionState } from "react";
import { signIn, type LoginState } from "./actions";

const initialState: LoginState = {};

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, initialState);
  return (
    <form action={action} className="login-form">
      <label>Email administrator<input name="email" type="email" autoComplete="username" required maxLength={254} /></label>
      <label>Kata sandi<input name="password" type="password" autoComplete="current-password" required maxLength={256} /></label>
      {state.error && <p role="alert" className="form-error">{state.error}</p>}
      <button className="button button-dark button-wide" disabled={pending}>{pending ? "Memverifikasi…" : "Masuk ke dashboard"}</button>
    </form>
  );
}
