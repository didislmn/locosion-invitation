import Link from "next/link";
import { notFound } from "next/navigation";
import { MediaUploader } from "@/components/media-uploader";
import { PageHeading } from "@/components/page-heading";
import { getRows, text } from "@/lib/data";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buildPrivateRsvpPath } from "@/lib/guest-tokens";
import { CopyRsvpLink } from "@/components/copy-rsvp-link";
import { addGalleryImage, addInvitationGuest, saveEvent, saveInvitation, updateInvitationGuest } from "../../actions";
import { isInvitationMediaObjectPath, mediaReferenceLabel } from "@/lib/media-reference";

export default async function EditInvitationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin();
  const supabase = await createClient();
  const [invitations, templates, events, gallery, guestResult] = await Promise.all([
    getRows("invitations"),
    getRows("templates"),
    getRows("events", { order: "start_at", ascending: true }),
    getRows("gallery", { order: "sort_order", ascending: true }),
    supabase
      .from("guests")
      .select("id, invitation_id, name, phone, invitation_token")
      .eq("invitation_id", id)
      .order("name", { ascending: true }),
  ]);
  if (guestResult.error) throw new Error(`Could not load invitation guests: ${guestResult.error.message}`);
  const invitation = invitations.find((item) => String(item.id) === id);
  if (!invitation) notFound();

  const invitationEvents = events.filter((event) => String(event.invitation_id) === id);
  const invitationGallery = gallery.filter((item) => String(item.invitation_id) === id);
  const guests = guestResult.data ?? [];
  const slug = text(invitation, "slug");
  return (
    <>
      <PageHeading eyebrow="UNDANGAN · EDITOR" title={text(invitation, "title") || "Detail undangan"} description={`Kelola konten dan publikasi untuk /i/${text(invitation, "slug")}`} action={<Link href={`/i/${text(invitation, "slug")}`} className="button button-light" target="_blank">Pratinjau ↗</Link>} />
      <div className="editor-sections">
        <section className="panel">
          <div className="panel-heading"><div><p className="eyebrow">KONTEN UTAMA</p><h2>Pasangan & publikasi</h2></div></div>
          <form action={saveInvitation} className="editor-form">
            <input type="hidden" name="id" value={id} />
            <label>Judul undangan<input name="title" defaultValue={text(invitation, "title")} required maxLength={120} /></label>
            <div className="form-grid">
              <label>Nama mempelai perempuan<input name="bride_name" defaultValue={text(invitation, "bride_name")} required maxLength={120} /></label>
              <label>Nama mempelai laki-laki<input name="groom_name" defaultValue={text(invitation, "groom_name")} required maxLength={120} /></label>
            </div>
            <label>Tanggal pernikahan<input name="wedding_date" type="date" defaultValue={text(invitation, "wedding_date").slice(0, 10)} /></label>
            <label>Slug publik<input name="slug" defaultValue={text(invitation, "slug")} required maxLength={90} /></label>
            <label>Template
              <select name="template_id" defaultValue={text(invitation, "template_id")}>
                <option value="">Tanpa template</option>
                {templates.map((template, index) => <option key={String(template.id ?? index)} value={String(template.id)}>{text(template, "name")}</option>)}
              </select>
            </label>
            <label>Status publikasi<select name="status" defaultValue={text(invitation, "status") || "draft"}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>
            <MediaUploader kind="audio" name="music_url" label="Musik undangan (MP3, MP4 audio, OGG, WAV · maks. 15 MB)" invitationId={id} initialPath={isInvitationMediaObjectPath(invitation.music_url) ? text(invitation, "music_url") : ""} hasLegacyReference={Boolean(invitation.music_url) && !isInvitationMediaObjectPath(invitation.music_url)} />
            <div className="form-actions"><button className="button button-dark">Simpan perubahan</button></div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-heading"><div><p className="eyebrow">RANGKAIAN HARI</p><h2>Informasi acara</h2></div></div>
          {invitationEvents.map((event, index) => <div className="event-row" key={String(event.id ?? index)}><strong>{text(event, "title")}</strong><span>{text(event, "start_at")} · {text(event, "venue_name")}</span></div>)}
          <form action={saveEvent} className="editor-form compact-form">
            <input type="hidden" name="invitation_id" value={id} />
            <div className="form-grid"><label>Nama acara<input name="name" placeholder="Akad Nikah" required maxLength={120} /></label><label>Jenis acara<select name="event_type" defaultValue="ceremony"><option value="ceremony">Akad / upacara</option><option value="reception">Resepsi</option><option value="other">Lainnya</option></select></label></div>
            <div className="form-grid"><label>Tanggal<input name="event_date" type="date" required /></label><label>Waktu<input name="start_time" type="time" required /></label></div>
            <label>Lokasi<input name="venue" placeholder="Nama venue" required maxLength={180} /></label>
            <label>Alamat<textarea name="address" rows={2} maxLength={500} /></label>
            <button className="button button-light">＋ Tambahkan acara</button>
          </form>
        </section>

        <section className="panel">
          <div className="panel-heading"><div><p className="eyebrow">KENANGAN</p><h2>Foto galeri</h2></div></div>
          {invitationGallery.length > 0 && <div className="gallery-list">{invitationGallery.map((image, index) => <div className="gallery-row" key={String(image.id ?? index)}><span>{text(image, "caption") || mediaReferenceLabel(image.image_url)}</span><small>{mediaReferenceLabel(image.image_url)}</small></div>)}</div>}
          <form action={addGalleryImage} className="editor-form compact-form">
            <input type="hidden" name="invitation_id" value={id} />
            <MediaUploader kind="image" name="image_url" label="Unggah foto (JPEG, PNG, WebP, AVIF · maks. 8 MB)" invitationId={id} required />
            <label>Caption<input name="caption" maxLength={180} /></label>
            <button className="button button-light">＋ Tambahkan ke galeri</button>
          </form>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div><p className="eyebrow">DISTRIBUSI RSVP</p><h2>Daftar tamu</h2></div>
            <span className="status-pill">{guests.length} tamu</span>
          </div>
          <form action={addInvitationGuest} className="editor-form compact-form">
            <input type="hidden" name="invitation_id" value={id} />
            <div className="form-grid">
              <label>Nama tamu<input name="guest_name" required maxLength={120} /></label>
              <label>Nomor telepon<input name="phone" type="tel" maxLength={40} /></label>
            </div>
            <button className="button button-light">＋ Tambahkan tamu</button>
          </form>
          {guests.length > 0 ? (
            <div className="table-scroll">
              <table>
                <thead><tr><th>Nama tamu</th><th>Nomor telepon</th><th>Undangan RSVP</th></tr></thead>
                <tbody>
                  {guests.map((guest) => (
                    <tr key={String(guest.id)}>
                      <td colSpan={2}>
                        <form action={updateInvitationGuest} className="inline-form guest-edit-form">
                          <input type="hidden" name="invitation_id" value={id} />
                          <input type="hidden" name="guest_id" value={String(guest.id)} />
                          <input aria-label="Nama tamu" name="guest_name" defaultValue={String(guest.name ?? "")} required maxLength={120} />
                          <input aria-label="Nomor telepon" name="phone" type="tel" defaultValue={String(guest.phone ?? "")} maxLength={40} />
                          <button className="table-action">Simpan</button>
                        </form>
                      </td>
                      <td><CopyRsvpLink path={buildPrivateRsvpPath(slug, String(guest.invitation_token))} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="empty-note">Belum ada tamu. Tambahkan tamu untuk membuat tautan RSVP pribadi.</p>}
          <p className="field-note">Token tidak ditampilkan sebagai teks; salin tautan hanya dari ruang admin. Tautan RSVP aktif setelah undangan dipublikasikan.</p>
        </section>
      </div>
    </>
  );
}
