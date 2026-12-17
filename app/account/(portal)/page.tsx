import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { getRows, text } from "@/lib/data";
import { requireCustomer } from "@/lib/auth";

export default async function CustomerDashboardPage() {
  const customer = await requireCustomer();
  const [invitations, templates] = await Promise.all([getRows("invitations"), getRows("templates")]);
  const ownInvitations = invitations.filter((invitation) => text(invitation, "owner_id") === customer.id);
  return <>
    <PageHeading eyebrow="RUANG PRIBADI · LOCOSION" title={`Halo, ${customer.name.split(" ")[0]}.`} description="Satu tempat untuk merangkai undangan dan detail perayaan Anda." action={<Link href="/account/new" className="button button-dark">＋ Buat undangan</Link>} />
    <section className="customer-intro-panel"><div><p className="eyebrow">MULAI DARI SEBUAH DESAIN</p><h2>{templates.length} desain siap<br /><em>menjadi cerita Anda.</em></h2></div><Link href="/templates" className="text-link">Jelajahi koleksi ↗</Link></section>
    <section className="customer-invitations"><div className="panel-heading"><div><p className="eyebrow">KOLEKSI PERSONAL</p><h2>Undangan saya</h2></div></div>
      {ownInvitations.length ? <div className="table-scroll"><table><thead><tr><th>Undangan</th><th>Slug</th><th>Status</th><th></th></tr></thead><tbody>
        {ownInvitations.map((invitation, index) => <tr key={String(invitation.id ?? index)}><td><strong>{text(invitation, "title") || `${text(invitation, "bride_name")} & ${text(invitation, "groom_name")}`}</strong></td><td>{text(invitation, "slug")}</td><td><span className="status-pill">{text(invitation, "status") || "draft"}</span></td><td><Link className="table-action" href={`/account/invitations/${String(invitation.id)}`}>Edit undangan ↗</Link></td></tr>)}
      </tbody></table></div> : <p className="empty-note">Belum ada undangan di akun Anda. Pilih desain dan buat yang pertama.</p>}
    </section>
  </>;
}
