import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeading } from "@/components/page-heading";
import { getRows, text } from "@/lib/data";

export default async function CustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [profiles, invitations] = await Promise.all([getRows("profiles"), getRows("invitations")]);
  const customer = profiles.find((profile) => text(profile, "id") === id && text(profile, "role") === "customer");
  if (!customer) notFound();
  const customerInvitations = invitations.filter((invitation) => text(invitation, "owner_id") === id);
  return (
    <>
      <PageHeading eyebrow="PELANGGAN · PROFIL" title={text(customer, "full_name", "name") || "Detail pelanggan"} description={text(customer, "email")} action={<Link href={`/admin/invitations/new?customer=${id}`} className="button button-dark">＋ Buat undangan</Link>} />
      <section className="stat-grid stat-grid-three">
        <article className="stat-card"><div className="stat-card-top"><span>Undangan</span></div><strong>{customerInvitations.length}</strong><small>Terhubung dengan akun pelanggan</small></article>
        <article className="stat-card"><div className="stat-card-top"><span>Status akun</span></div><strong className="stat-text">{text(customer, "status") || "Aktif"}</strong><small>Profil LOCOSION</small></article>
        <article className="stat-card"><div className="stat-card-top"><span>Bergabung</span></div><strong className="stat-text">{formatDate(customer.created_at)}</strong><small>Tanggal pendaftaran</small></article>
      </section>
      <section className="panel">
        <div className="panel-heading"><div><p className="eyebrow">KARYA PELANGGAN</p><h2>Daftar undangan</h2></div></div>
        {customerInvitations.length ? <div className="table-scroll"><table><thead><tr><th>Nama</th><th>Slug</th><th>Status</th><th></th></tr></thead><tbody>
          {customerInvitations.map((invitation, index) => <tr key={String(invitation.id ?? index)}><td>{text(invitation, "title") || "Undangan"}</td><td>{text(invitation, "slug")}</td><td><span className="status-pill">{text(invitation, "status") || "draft"}</span></td><td><Link className="table-action" href={`/admin/invitations/${String(invitation.id)}`}>Kelola ↗</Link></td></tr>)}
        </tbody></table></div> : <p className="empty-note">Belum ada undangan milik pelanggan ini.</p>}
      </section>
    </>
  );
}

function formatDate(value: unknown) {
  const date = value ? new Date(String(value)) : null;
  return date && !Number.isNaN(date.valueOf()) ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(date) : "—";
}
