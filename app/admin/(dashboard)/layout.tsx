import { Suspense, type ReactNode } from "react";
import { requireAdmin } from "@/lib/auth";
import { AdminSidebar } from "@/components/admin-sidebar";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="loading-screen">Membuka ruang kerja…</div>}>
      <AuthenticatedWorkspace>{children}</AuthenticatedWorkspace>
    </Suspense>
  );
}

async function AuthenticatedWorkspace({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="admin-shell">
      <AdminSidebar admin={admin} />
      <main className="admin-main">
        <div className="mobile-admin-brand">LOCOSION <span>STUDIO ADMIN</span></div>
        {children}
      </main>
    </div>
  );
}
