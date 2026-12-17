import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { getRows, text } from "@/lib/data";

export default async function InvitationsPage() {
  const invitations = await getRows("invitations", { order: "created_at" });
  return (
    <>
      <PageHeading
        eyebrow="KARYA LOCOSION"
        title="Undangan"
        description="Kelola undangan mandiri dan proyek yang dibuat bersama pelanggan."
        action={<Link href="/admin/invitations/new" className="button button-dark">＋ Buat undangan</Link>}
      />
      <section className="panel">
        <div className="panel-heading"><div><p className="eyebrow">KOLEKSI</p><h2>{invitations.length} undangan</h2></div></div>
        {invitations.length ? (
          <div className="table-scroll"><table><thead><tr><th>Nama undangan</th><th>Slug</th><th>Status</th><th>Dibuat</th><th></th></tr></thead>
            <tbody>{invitations.map((invitation, index) => (
              <tr key={String(invitation.id ?? index)}>
                <td><strong>{text(invitation, "title") || `${text(invitation, "bride_name")} & ${text(invitation, "groom_name")}`}</strong></td>
                <td>{text(invitation, "slug") || "—"}</td>
                <td><span className="status-pill">{text(invitation, "status") || "draft"}</span></td>
                <td>{formatDate(invitation.created_at)}</td>
                <td><Link className="table-action" href={`/admin/invitations/${String(invitation.id)}`}>Kelola ↗</Link></td>
              </tr>
            ))}</tbody></table></div>
        ) : <p className="empty-note">Belum ada undangan. Buat undangan pertama untuk memulai.</p>}
      </section>
    </>
  );
}

function formatDate(value: unknown) {
  const date = value ? new Date(String(value)) : null;
  return date && !Number.isNaN(date.valueOf())
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(date)
    : "—";
}
