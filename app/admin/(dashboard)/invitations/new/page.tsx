import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { getRows, text } from "@/lib/data";
import { saveInvitation } from "../../actions";

export default async function NewInvitationPage({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  const [{ customer = "" }, customers, templates] = await Promise.all([
    searchParams,
    getRows("profiles"),
    getRows("templates", { order: "created_at" }),
  ]);
  return (
    <>
      <PageHeading eyebrow="UNDANGAN · BARU" title="Mulai sebuah cerita." description="Buat undangan draft untuk pelanggan atau akun studio." />
      <div className="form-page">
        <section className="panel">
          <form action={saveInvitation} className="editor-form">
            <FormInput label="Judul undangan" name="title" placeholder="Pernikahan Alya & Rama" required />
            <div className="form-grid">
              <FormInput label="Nama mempelai perempuan" name="bride_name" required />
              <FormInput label="Nama mempelai laki-laki" name="groom_name" required />
            </div>
            <label>Tanggal pernikahan<input name="wedding_date" type="date" /></label>
            <FormInput label="Slug publik" name="slug" placeholder="alya-rama" required hint="URL: /i/alya-rama" />
            <label>Pelanggan
              <select name="customer_id" defaultValue={customer}>
                <option value="">Akun studio (saya)</option>
                {customers.filter((customer) => text(customer, "role") === "customer").map((customer, index) => (
                  <option value={text(customer, "id")} key={String(customer.id ?? index)}>
                    {text(customer, "full_name", "name", "email") || "Pelanggan"}
                  </option>
                ))}
              </select>
            </label>
            <label>Template
              <select name="template_id" defaultValue="">
                <option value="">Pilih nanti</option>
                {templates.map((template, index) => <option value={String(template.id)} key={String(template.id ?? index)}>{text(template, "name")}</option>)}
              </select>
            </label>
            <label>Status
              <select name="status" defaultValue="draft"><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select>
            </label>
            <div className="form-actions"><Link href="/admin/invitations" className="button button-light">Batal</Link><button className="button button-dark">Buat undangan</button></div>
          </form>
        </section>
        <aside className="editor-aside"><p className="eyebrow">CATATAN</p><p>Undangan baru dibuat sebagai draft. Setelah acara, galeri, dan detailnya siap, ubah status menjadi published untuk membagikannya.</p><span className="aside-rule" /><small>Setiap unggahan media dikelompokkan di bawah identitas akun administrator.</small></aside>
      </div>
    </>
  );
}

function FormInput({ label, name, placeholder, required, hint }: { label: string; name: string; placeholder?: string; required?: boolean; hint?: string }) {
  return <label>{label}<input name={name} placeholder={placeholder} required={required} maxLength={name === "slug" ? 90 : 120} />{hint && <small className="field-hint">{hint}</small>}</label>;
}
