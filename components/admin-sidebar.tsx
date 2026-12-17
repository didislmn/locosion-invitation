import Link from "next/link";
import { signOut } from "@/app/admin/login/actions";
import type { AdminIdentity } from "@/lib/auth";

const links = [
  { href: "/admin", label: "Ringkasan", icon: "01" },
  { href: "/admin/invitations", label: "Undangan", icon: "02" },
  { href: "/admin/templates", label: "Template", icon: "03" },
  { href: "/admin/customers", label: "Pelanggan", icon: "04" },
  { href: "/admin/orders", label: "Pesanan", icon: "05" },
];

export function AdminSidebar({ admin }: { admin: AdminIdentity }) {
  return (
    <aside className="admin-sidebar">
      <Link href="/admin" className="brand-lockup" aria-label="Locosion Admin">
        <span className="brand-mark">L</span>
        <span>
          <strong>LOCOSION</strong>
          <small>STUDIO ADMIN</small>
        </span>
      </Link>

      <div className="sidebar-label">WORKSPACE</div>
      <nav className="sidebar-nav" aria-label="Navigasi dashboard">
        {links.map((link) => (
          <Link href={link.href} key={link.href}>
            <span className="nav-number">{link.icon}</span>
            {link.label}
          </Link>
        ))}
      </nav>

      <div className="sidebar-bottom">
        <div className="admin-profile">
          <span className="avatar">{admin.name.charAt(0).toUpperCase()}</span>
          <span>
            <strong>{admin.name}</strong>
            <small>{admin.email}</small>
          </span>
        </div>
        <form action={signOut}>
          <button type="submit" className="logout-button">Keluar dari akun ↗</button>
        </form>
      </div>
    </aside>
  );
}
