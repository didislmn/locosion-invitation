import Link from "next/link";
import { Suspense } from "react";
import { getPublicTemplateCatalog, text } from "@/lib/data";

export default function Home() {
  return (
    <main className="public-site">
      <nav className="site-nav">
        <Link href="/" className="wordmark">LOCOSION<span>STUDIO</span></Link>
        <div className="site-nav-links"><Link href="/templates">Koleksi</Link><Link href="/admin/login">Studio</Link></div>
      </nav>

      <section className="hero-section">
        <div className="hero-caption"><span>UNDANGAN DIGITAL</span><i /> CERITA CINTA ANDA, DIRANGKAI DENGAN INDAH</div>
        <h1>Your Story,<br /><em>Beautifully Invited.</em></h1>
        <p>Setiap perayaan punya cerita. Kami merangkai undangan digital yang personal, penuh makna, dan layak dikenang selamanya.</p>
        <Link href="/templates" className="button button-dark hero-cta">JELAJAHI KOLEKSI <span>↗</span></Link>
        <div className="hero-flower" aria-hidden="true"><span>✳</span><i>THE ART OF CELEBRATION</i></div>
        <div className="hero-index">EST. 2026 <span>·</span> JAKARTA, INDONESIA</div>
      </section>

      <section id="templates" className="home-collection">
        <div className="section-heading">
          <div><p className="eyebrow">DIBUAT DENGAN PENUH PERHATIAN</p><h2>Discover our<br /><em>collection.</em></h2></div>
          <Link href="/templates" className="text-link">Semua template ↗</Link>
        </div>
        <Suspense fallback={<div className="template-skeleton">Memuat koleksi…</div>}>
          <FeaturedTemplates />
        </Suspense>
      </section>

      <section className="home-note">
        <p className="eyebrow">YOUR DAY, YOUR WAY</p>
        <h2>Dirancang bersama.<br /><em>Dirayakan selamanya.</em></h2>
        <p>Pilih desain dan kreasikan sendiri, atau percayakan seluruh detailnya kepada tim studio kami.</p>
        <Link href="/templates" className="text-link">Temukan cara yang tepat ↗</Link>
      </section>

      <footer className="site-footer"><Link href="/" className="wordmark">LOCOSION<span>STUDIO</span></Link><small>© 2026 LOCOSION STUDIO · MERANGKAI CERITA DALAM SETIAP PERAYAAN</small></footer>
    </main>
  );
}

async function FeaturedTemplates() {
  const result = await getPublicTemplateCatalog();
  if (result.error) return <div className="empty-collection" role="alert"><p>Koleksi belum dapat dimuat.</p><small>Pastikan izin baca publik untuk template aktif telah dikonfigurasi di Supabase.</small></div>;
  const templates = result.templates.slice(0, 3);
  if (!templates.length) {
    return <div className="empty-collection"><p>Koleksi terbaru sedang disiapkan.</p><Link href="/templates" className="text-link">Kunjungi katalog template ↗</Link></div>;
  }
  return <div className="public-template-grid">
    {templates.map((template, index) => (
      <Link href="/templates" className="public-template-card" key={String(template.id ?? index)}>
        <div className="public-template-art">
          {text(template, "preview_url")
            ? <div role="img" aria-label={`Preview ${text(template, "name")}`} className="template-art-image" style={{ backgroundImage: `url("${text(template, "preview_url").replace(/["\\]/g, "")}")` }} />
            : <div className={`template-art-placeholder art-${index + 1}`}><span>THE WEDDING OF</span><strong>{text(template, "name") || "Forever"}</strong><i>LOCOSION STUDIO</i></div>}
          <span className="collection-index">0{index + 1}</span>
        </div>
        <div className="public-template-meta"><span><strong>{text(template, "name") || "Undangan"}</strong><small>{text(template, "description") || "Wedding invitation collection"}</small></span><span className="template-price">{formatMoney(template.price)}</span></div>
      </Link>
    ))}
  </div>;
}

function formatMoney(value: unknown) {
  const amount = Number(value);
  return Number.isFinite(amount) ? new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount) : "Hubungi kami";
}
