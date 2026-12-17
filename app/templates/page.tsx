import Link from "next/link";
import { getPublicTemplateCatalog, text } from "@/lib/data";

export default async function TemplatesPage() {
  const result = await getPublicTemplateCatalog();
  const templates = result.templates;
  return (
    <main className="public-site">
      <nav className="site-nav"><Link href="/" className="wordmark">LOCOSION<span>STUDIO</span></Link><div className="site-nav-links"><Link href="/">Beranda</Link><Link href="/admin/login">Studio</Link></div></nav>
      <header className="catalog-heading"><p className="eyebrow">KOLEKSI UNDANGAN DIGITAL</p><h1>A design for<br /><em>your forever.</em></h1><p>Temukan desain yang terasa seperti kisah Anda—lalu personalisasikan setiap detailnya.</p></header>
      {result.error ? <div className="empty-collection catalog-empty" role="alert"><p>Koleksi belum dapat dimuat.</p><small>Pastikan izin baca publik untuk template aktif telah dikonfigurasi di Supabase.</small></div> : templates.length ? <section className="catalog-grid">
        {templates.map((template, index) => <article className="catalog-card" key={String(template.id ?? index)}>
          <div className="catalog-art">
            {text(template, "preview_url")
              ? <div role="img" aria-label={`Preview ${text(template, "name")}`} className="template-art-image" style={{ backgroundImage: `url("${text(template, "preview_url").replace(/["\\]/g, "")}")` }} />
              : <div className={`template-art-placeholder art-${index % 3 + 1}`}><span>THE WEDDING OF</span><strong>{text(template, "name") || "Forever"}</strong><i>LOCOSION STUDIO</i></div>}
            <span className="collection-index">NO. {String(index + 1).padStart(2, "0")}</span>
          </div>
          <div className="catalog-meta"><div><h2>{text(template, "name") || "Undangan"}</h2><p>{text(template, "description") || "A considered design for your celebration."}</p></div><strong>{formatMoney(template.price)}</strong></div>
          <Link href={`/register?template=${encodeURIComponent(String(template.id))}`} className="catalog-cta">PILIH DESAIN <span>↗</span></Link>
        </article>)}
      </section> : <div className="empty-collection catalog-empty"><p>Belum ada template aktif yang tersedia.</p><small>Koleksi akan tampil di sini setelah diterbitkan oleh studio.</small></div>}
      <footer className="site-footer"><Link href="/" className="wordmark">LOCOSION<span>STUDIO</span></Link><small>© 2026 LOCOSION STUDIO</small></footer>
    </main>
  );
}

function formatMoney(value: unknown) {
  const amount = Number(value);
  return Number.isFinite(amount) ? new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount) : "Harga melalui studio";
}
