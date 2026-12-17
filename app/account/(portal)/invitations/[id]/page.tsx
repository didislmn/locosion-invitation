import Link from "next/link";
import { notFound } from "next/navigation";
import { MediaUploader } from "@/components/media-uploader";
import { PageHeading } from "@/components/page-heading";
import { requireCustomer } from "@/lib/auth";
import { getRows, text } from "@/lib/data";
import { isInvitationMediaObjectPath, mediaReferenceLabel } from "@/lib/media-reference";
import { addCustomerImage, saveCustomerEvent, saveCustomerInvitation } from "../../actions";

export default async function CustomerInvitationEditor({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, customer] = await Promise.all([params, requireCustomer()]);
  const [invitations, templates, events, gallery] = await Promise.all([getRows("invitations"), getRows("templates"), getRows("events"), getRows("gallery")]);
  const invitation = invitations.find((item) => String(item.id) === id && text(item, "owner_id") === customer.id);
  if (!invitation) notFound();
  const ownEvents = events.filter((item) => String(item.invitation_id) === id);
  const ownGallery = gallery.filter((item) => String(item.invitation_id) === id);
  return <>
    <PageHeading eyebrow="UNDANGAN · EDITOR" title={text(invitation, "title") || "Undangan Anda"} description="Simpan progres kapan saja dan bagikan setelah siap." action={<Link href={`/i/${text(invitation, "slug")}`} target="_blank" className="button button-light">Pratinjau ↗</Link>} />
    <div className="editor-sections">
      <section className="panel"><div className="panel-heading"><div><p className="eyebrow">IDENTITAS</p><h2>Pasangan & publikasi</h2></div></div>
        <form action={saveCustomerInvitation} className="editor-form">
          <input type="hidden" name="id" value={id} />
          <label>Judul undangan<input name="title" defaultValue={text(invitation, "title")} required maxLength={120} /></label>
          <div className="form-grid"><label>Nama mempelai perempuan<input name="bride_name" defaultValue={text(invitation, "bride_name")} required maxLength={120} /></label><label>Nama mempelai laki-laki<input name="groom_name" defaultValue={text(invitation, "groom_name")} required maxLength={120} /></label></div>
          <label>Tanggal pernikahan<input name="wedding_date" type="date" defaultValue={text(invitation, "wedding_date").slice(0, 10)} /></label>
          <label>Slug publik<input name="slug" defaultValue={text(invitation, "slug")} required maxLength={90} /></label>
          <label>Template<select name="template_id" defaultValue={text(invitation, "template_id")}><option value="">Tanpa template</option>{templates.map((item, index) => <option value={String(item.id)} key={String(item.id ?? index)}>{text(item, "name")}</option>)}</select></label>
          <label>Status<select name="status" defaultValue={text(invitation, "status") || "draft"}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
          <MediaUploader portalScope="customer" kind="audio" name="music_url" label="Musik undangan (MP3, MP4 audio, OGG, WAV · maks. 15 MB)" invitationId={id} initialPath={isInvitationMediaObjectPath(invitation.music_url) ? text(invitation, "music_url") : ""} hasLegacyReference={Boolean(invitation.music_url) && !isInvitationMediaObjectPath(invitation.music_url)} />
          <button className="button button-dark">Simpan undangan</button>
        </form>
      </section>
      <section className="panel"><div className="panel-heading"><div><p className="eyebrow">DETAIL PERAYAAN</p><h2>Acara</h2></div></div>
        {ownEvents.map((event, index) => <div className="event-row" key={String(event.id ?? index)}><strong>{text(event, "title")}</strong><span>{text(event, "start_at")} · {text(event, "venue_name")}</span></div>)}
        <form action={saveCustomerEvent} className="editor-form compact-form">
          <input type="hidden" name="invitation_id" value={id} />
          <div className="form-grid"><label>Nama acara<input name="name" placeholder="Akad Nikah" required maxLength={120} /></label><label>Jenis acara<select name="event_type" defaultValue="ceremony"><option value="ceremony">Akad / upacara</option><option value="reception">Resepsi</option><option value="other">Lainnya</option></select></label></div>
          <div className="form-grid"><label>Tanggal<input name="event_date" type="date" required /></label><label>Waktu<input name="start_time" type="time" required /></label></div>
          <label>Lokasi<input name="venue" required maxLength={180} /></label><label>Alamat<textarea name="address" rows={2} maxLength={500} /></label>
          <button className="button button-light">＋ Tambahkan acara</button>
        </form>
      </section>
      <section className="panel"><div className="panel-heading"><div><p className="eyebrow">KENANGAN</p><h2>Galeri foto</h2></div></div>
        {ownGallery.map((image, index) => <div className="gallery-row" key={String(image.id ?? index)}><span>{text(image, "caption") || mediaReferenceLabel(image.image_url)}</span></div>)}
        <form action={addCustomerImage} className="editor-form compact-form">
          <input type="hidden" name="invitation_id" value={id} />
          <MediaUploader portalScope="customer" kind="image" name="image_url" label="Unggah foto (JPEG, PNG, WebP, AVIF · maks. 8 MB)" invitationId={id} required />
          <label>Caption<input name="caption" maxLength={180} /></label>
          <button className="button button-light">＋ Tambahkan foto</button>
        </form>
      </section>
    </div>
  </>;
}
