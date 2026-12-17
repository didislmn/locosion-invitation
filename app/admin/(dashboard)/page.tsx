import Link from "next/link";
import { PageHeading } from "@/components/page-heading";
import { getDashboardData, text } from "@/lib/data";

const numberFormat = new Intl.NumberFormat("id-ID");

export default async function DashboardPage() {
  const data = await getDashboardData();
  const stats = [
    { label: "Total undangan", count: data.counts.invitations, note: "Seluruh undangan tersimpan" },
    { label: "Total pelanggan", count: data.counts.customers, note: "Profil yang terdaftar" },
    { label: "Total pesanan", count: data.counts.orders, note: "Pesanan yang tercatat" },
    { label: "Total RSVP", count: data.counts.rsvps, note: "Konfirmasi dari tamu" },
  ];

  return (
    <>
      <PageHeading eyebrow="DASHBOARD · LOCOSION STUDIO" title="Selamat datang kembali." description="Ikhtisar aktivitas undangan digital Anda hari ini." />
      <section className="stat-grid" aria-label="Ringkasan statistik">
        {stats.map((stat, index) => (
          <article className="stat-card" key={stat.label}>
            <div className="stat-card-top"><span>{stat.label}</span><span className="stat-index">0{index + 1}</span></div>
            <strong>{numberFormat.format(stat.count)}</strong>
            <small>{stat.note}</small>
          </article>
        ))}
      </section>

      <div className="dashboard-columns">
        <section className="panel">
          <div className="panel-heading">
            <div><p className="eyebrow">TERBARU</p><h2>Pesanan masuk</h2></div>
            <Link href="/admin/orders" className="text-link">Semua pesanan ↗</Link>
          </div>
          {data.recentOrders.length ? (
            <div className="table-scroll"><table><thead><tr><th>Pelanggan</th><th>Layanan</th><th>Nominal</th><th>Pembayaran</th></tr></thead>
              <tbody>{data.recentOrders.map((order, index) => {
                const payment = data.recentPayments.find((row) => String(row.order_id) === String(order.id));
                return (
                <tr key={String(order.id ?? index)}>
                  <td>{text(order, "customer_name", "name", "email") || text(order, "order_number", "id") || "Pesanan"}</td>
                  <td>{text(order, "service_type", "service", "type") || "—"}</td>
                  <td>{formatMoney(payment?.amount ?? order.amount ?? order.total_amount ?? order.price)}</td>
                  <td><span className="status-pill">{text(payment ?? {}, "status") || "pending"}</span></td>
                </tr>
                );
              })}</tbody></table></div>
          ) : <p className="empty-note">Belum ada pesanan tercatat.</p>}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div><p className="eyebrow">AKTIVITAS</p><h2>Undangan terbaru</h2></div>
            <Link href="/admin/invitations" className="text-link">Lihat semua ↗</Link>
          </div>
          <div className="recent-list">
            {data.recentInvitations.length ? data.recentInvitations.map((invitation, index) => (
              <Link href={`/admin/invitations/${String(invitation.id)}`} className="recent-item" key={String(invitation.id ?? index)}>
                <span className="recent-mark">{String(index + 1).padStart(2, "0")}</span>
                <span><strong>{text(invitation, "title", "bride_name") || "Undangan tanpa judul"}</strong><small>{text(invitation, "groom_name") ? `& ${text(invitation, "groom_name")}` : text(invitation, "slug")}</small></span>
                <span className="status-pill">{text(invitation, "status") || "draft"}</span>
              </Link>
            )) : <p className="empty-note">Belum ada undangan.</p>}
          </div>
        </section>
      </div>
    </>
  );
}

function formatMoney(value: unknown) {
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(amount)
    : "—";
}
