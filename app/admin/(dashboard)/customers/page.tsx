import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { getRows, text } from "@/lib/data";

export default async function CustomersPage() {
  const [profiles, invitations] = await Promise.all([
    getRows("profiles", { order: "created_at" }),
    getRows("invitations"),
  ]);
  const customers = profiles.filter((profile) => text(profile, "role") === "customer");
  return (
    <>
      <PageHeading eyebrow="KOMUNITAS LOCOSION" title="Pelanggan" description="Profil pelanggan serta undangan yang mereka percayakan kepada studio." />
      <section className="panel">
        <div className="panel-heading"><div><p className="eyebrow">DAFTAR AKUN</p><h2>{customers.length} pelanggan</h2></div></div>
        {customers.length ? <div className="table-scroll"><table><thead><tr><th>Nama</th><th>Email</th><th>Undangan</th><th>Terdaftar</th><th></th></tr></thead><tbody>
          {customers.map((customer, index) => {
            const userId = text(customer, "id");
            const count = invitations.filter((invitation) => text(invitation, "owner_id") === userId).length;
            return <tr key={String(customer.id ?? index)}>
              <td><strong>{text(customer, "full_name", "name") || "Pelanggan"}</strong></td>
              <td>{text(customer, "email") || "—"}</td>
              <td>{count}</td>
              <td>{formatDate(customer.created_at)}</td>
              <td><Link className="table-action" href={`/admin/customers/${userId}`}>Lihat detail ↗</Link></td>
            </tr>;
          })}
        </tbody></table></div> : <p className="empty-note">Belum ada profil dengan role customer.</p>}
      </section>
    </>
  );
}

function formatDate(value: unknown) {
  const date = value ? new Date(String(value)) : null;
  return date && !Number.isNaN(date.valueOf()) ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(date) : "—";
}
