import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicGuestForms } from "@/components/public-guest-forms";
import { CopyGiftAccount } from "@/components/copy-gift-account";
import { createClient } from "@/lib/supabase/server";
import { getPublicInvitation, getPublicWishes, text, type Row } from "@/lib/data";

export default async function PublicInvitationPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ token?: string | string[] }>;
}) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const invitationToken =
    typeof query.token === "string" && query.token.length <= 255
      ? query.token
      : "";
  const invitation = await getPublicInvitation(slug);
  if (!invitation) notFound();

  const publicWishes = await getPublicWishes(String(invitation.id));
  const supabase = await createClient();
  const { data: giftAccounts, error: giftError } = await supabase
    .from("gift_accounts")
    .select("id, bank_name, account_number, account_holder")
    .eq("invitation_id", String(invitation.id))
    .order("sort_order", { ascending: true });
  if (giftError) throw new Error(`Could not load gift accounts: ${giftError.message}`);
  const events = invitation.events;
  const gallery = invitation.gallery;
  const couple = `${text(invitation, "bride_name")} & ${text(invitation, "groom_name")}`;
  const eventDate = events[0] ? text(events[0], "start_at") : text(invitation, "wedding_date");
  const coverImage = text(gallery[0] ?? {}, "image_url");

  return (
    <main className="invitation-page">
      <nav className="invitation-nav"><Link href="/" className="wordmark">LOCOSION<span>STUDIO</span></Link><span>A DIGITAL INVITATION</span></nav>
      <section className="invitation-cover">
        <div className="invitation-cover-image" style={coverImage ? { backgroundImage: `linear-gradient(#1b1a1725,#1b1a1740),url("${coverImage.replace(/["\\]/g, "")}")` } : undefined} />
        <div className="invitation-cover-content"><p className="eyebrow">SAVE THE DATE</p><span className="invitation-script">The wedding of</span><h1>{couple}</h1><i>{formatDate(eventDate)}</i></div>
        {text(invitation, "music_url") && <audio className="invitation-audio" controls src={text(invitation, "music_url")}>Audio tidak didukung browser.</audio>}
      </section>

      <section className="invitation-intro"><p className="eyebrow">DENGAN PENUH RASA SYUKUR</p><h2>Dengan bahagia,<br /><em>kami mengundang Anda.</em></h2><p>Merupakan kehormatan bagi kami untuk berbagi momen istimewa ini bersama keluarga dan sahabat.</p></section>

      {events.length > 0 && <section className="invitation-events"><p className="eyebrow">DETAIL PERAYAAN</p><h2>Hari yang kami nantikan.</h2><div className="event-public-grid">{events.map((event, index) => <article key={String(event.id ?? index)}><span className="event-number">0{index + 1}</span><h3>{text(event, "title") || "Perayaan"}</h3><time>{formatDate(text(event, "start_at"))}{formatTime(text(event, "start_at")) ? ` · ${formatTime(text(event, "start_at"))}` : ""}</time><p><strong>{text(event, "venue_name")}</strong><br />{text(event, "address")}</p>{text(event, "event_type") && <small>{text(event, "event_type")}</small>}</article>)}</div></section>}

      {gallery.length > 0 && <section className="invitation-gallery"><p className="eyebrow">MOMEN KAMI</p><h2>Every picture tells<br /><em>a story.</em></h2><div className="public-gallery-grid">{gallery.map((image, index) => {
        const imageUrl = text(image, "image_url");
        return <div key={String(image.id ?? index)} className="public-gallery-item"><div role="img" aria-label={text(image, "caption") || "Foto pasangan"} style={imageUrl ? { backgroundImage: `url("${imageUrl.replace(/["\\]/g, "")}")` } : undefined} /><span>{text(image, "caption")}</span></div>;
      })}</div></section>}

      {giftAccounts && giftAccounts.length > 0 && (
        <section className="invitation-gifts">
          <p className="eyebrow">TANDA KASIH</p>
          <h2>Amplop digital</h2>
          <p>Doa dan kehadiran Anda adalah hadiah terindah bagi kami.</p>
          <div className="gift-account-grid">
            {giftAccounts.map((account) => (
              <article key={String(account.id)}>
                <span>{String(account.bank_name)}</span>
                <h3>{String(account.account_number)}</h3>
                <p>Atas nama {String(account.account_holder)}</p>
                <CopyGiftAccount accountNumber={String(account.account_number)} />
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="guestbook-section"><PublicGuestForms invitationId={String(invitation.id)} invitationToken={invitationToken} slug={slug}><div className="wish-list">{publicWishes.map((wish, index) => <Wish key={String(wish.id ?? index)} wish={wish} />)}</div></PublicGuestForms></section>
      <footer className="site-footer"><Link href="/" className="wordmark">LOCOSION<span>STUDIO</span></Link><small>DIBUAT DENGAN CINTA · © 2026 LOCOSION STUDIO</small></footer>
    </main>
  );
}

function Wish({ wish }: { wish: Row }) {
  return <article className="wish-entry"><p>“{text(wish, "message")}”</p><small>{text(wish, "guest_name")}</small></article>;
}

function formatDate(value: unknown) {
  const date = value ? new Date(String(value)) : null;
  return date && !Number.isNaN(date.valueOf())
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(date)
    : "DETAIL ACARA MENYUSUL";
}

function formatTime(value: string) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.valueOf())
    ? new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(date)
    : "";
}
