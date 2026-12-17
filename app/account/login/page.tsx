import Link from "next/link";
import { Suspense } from "react";
import { CustomerLoginForm } from "./login-form";

export default function CustomerLoginPage({ searchParams }: { searchParams: Promise<{ check_email?: string; next?: string }> }) {
  return <Suspense fallback={<div className="loading-screen">Membuka akun pelanggan…</div>}><CustomerLoginContent searchParams={searchParams} /></Suspense>;
}

async function CustomerLoginContent({ searchParams }: { searchParams: Promise<{ check_email?: string; next?: string }> }) {
  const query = await searchParams;
  const next = query.next?.startsWith("/account") ? query.next : "/account";
  return <main className="login-layout">
    <section className="login-panel">
      <Link href="/" className="brand-lockup login-brand"><span className="brand-mark">L</span><span><strong>LOCOSION</strong><small>PERSONAL STUDIO</small></span></Link>
      <p className="eyebrow">AKUN PELANGGAN</p>
      <h1>Selamat<br /><em>kembali.</em></h1>
      {query.check_email && <p className="notice-text">Periksa email Anda untuk konfirmasi akun, lalu masuk di sini.</p>}
      <CustomerLoginForm next={next} />
      <p className="login-intro account-switch">Belum memiliki akun? <Link href="/register">Daftar sekarang</Link></p>
    </section>
    <aside className="login-art" aria-label="Koleksi undangan LOCOSION"><div className="login-art-card"><span>MAKE IT PERSONAL</span><strong>your story</strong><i>LOCOSION · DIGITAL INVITATION</i></div></aside>
  </main>;
}
