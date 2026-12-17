import { MediaUploader } from "@/components/media-uploader";
import { PageHeading } from "@/components/page-heading";
import { getRows, text, value } from "@/lib/data";
import { createInvitationMediaSignedUrl } from "@/lib/media";
import { isInvitationMediaObjectPath } from "@/lib/media-reference";
import { createClient } from "@/lib/supabase/server";
import { saveTemplate } from "../actions";

export default async function TemplatesPage() {
  const [storedTemplates, supabase] = await Promise.all([
    getRows("templates", { order: "created_at" }),
    createClient(),
  ]);
  const templates = await Promise.all(
    storedTemplates.map(async (template) => {
      const reference = text(template, "preview_url");
      return {
        ...template,
        signed_preview_url: await createInvitationMediaSignedUrl(supabase, reference),
        preview_path: isInvitationMediaObjectPath(reference) ? reference : "",
        has_legacy_preview: Boolean(reference) && !isInvitationMediaObjectPath(reference),
      };
    }),
  );
  return (
    <>
      <PageHeading eyebrow="DESAIN LOCOSION" title="Katalog template" description="Kurasi desain yang tersedia untuk pelanggan self-service maupun assisted service." />
      <section className="panel template-create">
        <div className="panel-heading"><div><p className="eyebrow">TAMBAH DESAIN</p><h2>Publikasikan template baru</h2></div></div>
        <form action={saveTemplate} className="template-form">
          <label>Nama template<input name="name" required maxLength={120} /></label>
          <label>Harga (IDR)<input name="price" type="number" min="0" step="1000" required /></label>
          <label>Deskripsi<textarea name="description" rows={2} maxLength={500} /></label>
          <MediaUploader kind="image" name="preview_url" label="Unggah preview (maks. 8 MB)" />
          <label className="checkbox-field"><input type="checkbox" name="is_active" defaultChecked /> Aktif di katalog publik</label>
          <button className="button button-dark">Simpan template</button>
        </form>
      </section>

      <section className="template-grid">
        {templates.map((template, index) => (
          <article className="template-admin-card" key={String(template.id ?? index)}>
            <div className="template-preview">
              {text(template, "signed_preview_url")
                ? <div role="img" aria-label={`Preview ${text(template, "name")}`} className="template-admin-image" style={{ backgroundImage: `url("${text(template, "signed_preview_url").replace(/["\\]/g, "")}")` }} />
                : <div className="preview-placeholder"><span>LOCOSION</span><strong>{text(template, "name") || "Invitation"}</strong><i>Wedding Collection</i></div>}
              <span className={`status-pill ${value(template, "is_active") === true ? "status-active" : "status-muted"}`}>{value(template, "is_active") === true ? "Aktif" : "Nonaktif"}</span>
            </div>
            <form action={saveTemplate} className="editor-form template-edit-form">
              <input type="hidden" name="id" value={String(template.id)} />
              <label>Nama<input name="name" defaultValue={text(template, "name")} required maxLength={120} /></label>
              <label>Harga (IDR)<input name="price" type="number" min="0" step="1000" defaultValue={Number(value(template, "price") ?? 0)} required /></label>
              <MediaUploader
                kind="image"
                name="preview_url"
                label="Preview template"
                initialPath={template.preview_path}
                hasLegacyReference={template.has_legacy_preview}
              />
              <label>Deskripsi<textarea name="description" defaultValue={text(template, "description")} rows={2} maxLength={500} /></label>
              <label className="checkbox-field"><input type="checkbox" name="is_active" defaultChecked={value(template, "is_active") === true} /> Tampilkan ke publik</label>
              <button className="button button-light button-small">Simpan perubahan</button>
            </form>
          </article>
        ))}
        {!templates.length && <div className="empty-panel">Belum ada template. Tambahkan desain pertama menggunakan formulir di atas.</div>}
      </section>
    </>
  );
}
