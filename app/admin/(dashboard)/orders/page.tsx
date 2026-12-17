import { PageHeading } from "@/components/page-heading";
import { getRows, text } from "@/lib/data";

export default async function OrdersPage() {
  const [orders, payments, invitations, profiles] = await Promise.all([
    getRows("orders", { order: "created_at" }),
    getRows("payments", { order: "created_at" }),
    getRows("invitations"),
    getRows("profiles"),
  ]);
  const ownerByInvitation = new Map(invitations.map((invitation) => [String(invitation.id), text(invitation, "owner_id")]));
  const nameByOwner = new Map(profiles.map((profile) => [text(profile, "id"), text(profile, "full_name")]));
  return (
    <>
      <PageHeading eyebrow="TRANSAKSI STUDIO" title="Pesanan" description="Tinjau layanan, nilai transaksi, dan status pembayaran." />
      <section className="panel">
        <div className="panel-heading"><div><p className="eyebrow">SEMUA TRANSAKSI</p><h2>{orders.length} pesanan</h2></div></div>
        {orders.length ? <div className="table-scroll"><table><thead><tr><th>Nomor</th><th>Pelanggan</th><th>Layanan</th><th>Nominal</th><th>Pembayaran</th></tr></thead><tbody>
          {orders.map((order, index) => {
            const payment = payments.find((item) => String(item.order_id) === String(order.id));
            return <tr key={String(order.id ?? index)}>
            <td>{text(order, "order_number", "id") || "—"}</td>
            <td>{nameByOwner.get(ownerByInvitation.get(String(order.invitation_id)) ?? "") || "—"}</td>
            <td>{text(order, "service_type", "service") || "—"}</td>
            <td>{formatMoney(payment?.amount ?? order.amount ?? order.total_amount ?? order.price)}</td>
            <td><span className="status-pill">{text(payment ?? {}, "status") || "pending"}</span></td>
          </tr>;
          })}
        </tbody></table></div> : <p className="empty-note">Belum ada pesanan yang tercatat.</p>}
      </section>
      <p className="footnote">Status pembayaran hanya ditampilkan dari database. Perubahan status dinonaktifkan sampai provider pembayaran dan proses konfirmasi tepercaya ditentukan.</p>
    </>
  );
}

function formatMoney(value: unknown) {
  const amount = Number(value);
  return Number.isFinite(amount) ? new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount) : "—";
}
