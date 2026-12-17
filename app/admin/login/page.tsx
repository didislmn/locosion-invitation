import Link from "next/link";
import { LoginForm } from "./login-form";

export default function AdminLoginPage() {
  return (
    <main className="login-layout">
      <section className="login-panel">
        <Link href="/" className="brand-lockup login-brand">
          <span className="brand-mark">L</span><span><strong>LOCOSION</strong><small>STUDIO ADMIN</small></span>
        </Link>
        <p className="eyebrow">RUANG KERJA PRIVAT</p>
        <h1>Selamat datang<br /><em>kembali.</em></h1>
        <p className="login-intro">Masuk untuk mengelola cerita dan perayaan yang dipercayakan kepada Locosion.</p>
        <LoginForm />
        <Link href="/" className="back-link">← Kembali ke situs</Link>
      </section>
      <aside className="login-art" aria-label="Ilustrasi editorial undangan">
        <div className="login-art-card"><span>THE ART OF</span><strong>celebration</strong><i>LOCOSION · EST. 2026</i></div>
      </aside>
    </main>
  );
}
