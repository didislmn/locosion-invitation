import Link from "next/link";
import { Suspense } from "react";
import { RegisterForm } from "./register-form";

export default function RegisterPage({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  return <Suspense fallback={<div className="loading-screen">Menyiapkan akun…</div>}><RegisterContent searchParams={searchParams} /></Suspense>;
}

async function RegisterContent({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  const { template = "" } = await searchParams;
  return <main className="login-layout">
    <section className="login-panel">
      <Link href="/" className="brand-lockup login-brand"><span className="brand-mark">L</span><span><strong>LOCOSION</strong><small>PERSONAL STUDIO</small></span></Link>
      <p className="eyebrow">MULAI PERJALANAN ANDA</p>
      <h1>Buat ruang<br /><em>untuk cerita.</em></h1>
      <p className="login-intro">Buat akun untuk memilih template, mengatur detail perayaan, dan merancang undangan Anda sendiri.</p>
      <RegisterForm templateId={template} />
      <p className="login-intro account-switch">Sudah memiliki akun? <Link href="/account/login">Masuk di sini</Link></p>
    </section>
    <aside className="login-art" aria-label="Koleksi undangan LOCOSION"><div className="login-art-card"><span>YOUR DAY, YOUR WAY</span><strong>forever</strong><i>LOCOSION · DIGITAL INVITATION</i></div></aside>
  </main>;
}
