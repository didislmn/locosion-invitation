import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { requireCustomer } from "@/lib/auth";
import { signOutCustomer } from "./sign-out";

export default function CustomerPortalLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="loading-screen">Membuka ruang pribadi…</div>}><CustomerWorkspace>{children}</CustomerWorkspace></Suspense>;
}

async function CustomerWorkspace({ children }: { children: ReactNode }) {
  const customer = await requireCustomer();
  return <div className="customer-shell">
    <header className="customer-nav">
      <Link href="/" className="wordmark">LOCOSION<span>STUDIO</span></Link>
      <nav><Link href="/account">Undangan saya</Link><span>{customer.name}</span><form action={signOutCustomer}><button type="submit">Keluar</button></form></nav>
    </header>
    <main className="customer-main">{children}</main>
  </div>;
}
