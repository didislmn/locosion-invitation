import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { getRows, text } from "@/lib/data";
import { saveCustomerInvitation } from "../actions";

export default async function NewCustomerInvitationPage({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  const [{ template = "" }, templates] = await Promise.all([searchParams, getRows("templates")]);
  return <>
    <PageHeading eyebrow="UNDANGAN · SELF SERVICE" title="Beri bentuk cerita Anda." description="Lengkapi detail awal. Anda dapat menambahkan acara, foto, dan musik setelahnya." />
    <div className="form-page"><section className="panel"><form action={saveCustomerInvitation} className="editor-form">
      <label>Judul undangan<input name="title" placeholder="Pernikahan Alya & Rama" required maxLength={120} /></label>
      <div className="form-grid"><label>Nama mempelai perempuan<input name="bride_name" required maxLength={120} /></label><label>Nama mempelai laki-laki<input name="groom_name" required maxLength={120} /></label></div>
      <label>Tanggal pernikahan<input name="wedding_date" type="date" /></label>
      <label>Slug publik<input name="slug" placeholder="alya-rama" required maxLength={90} /><small className="field-hint">Link undangan: /i/nama-anda</small></label>
      <label>Template<select name="template_id" defaultValue={template}><option value="">Pilih nanti</option>{templates.filter((item) => item.is_active === true).map((item, index) => <option value={String(item.id)} key={String(item.id ?? index)}>{text(item, "name")}</option>)}</select></label>
      <label>Status<select name="status" defaultValue="draft"><option value="draft">Draft</option><option value="published">Published</option></select></label>
      <div className="form-actions"><Link href="/account" className="button button-light">Batal</Link><button className="button button-dark">Buat undangan</button></div>
    </form></section><aside className="editor-aside"><p className="eyebrow">SELF SERVICE</p><p>Undangan dimulai dalam status draft. Tambahkan detail perayaan, galeri, dan musik sebelum membagikan link kepada para tamu.</p></aside></div>
  </>;
}
