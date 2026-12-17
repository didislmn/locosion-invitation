import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LOCOSION — Digital Wedding Invitation",
  description: "Undangan digital personal yang merangkai cerita cinta dan perayaan.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
