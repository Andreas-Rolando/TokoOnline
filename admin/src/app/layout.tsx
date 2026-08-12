import type { Metadata } from "next";
import { Cormorant_Garamond, Lora } from "next/font/google";
import { RoleProvider, type AdminSession } from "@/lib/role-context";
import { AdminShell } from "@/components/admin-shell";
import { getSession } from "@/server/auth";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["400", "600"],
  style: ["normal", "italic"],
});

const lora = Lora({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "600"],
});

export const metadata: Metadata = {
  title: "Kalya & Co. — Admin Panel",
  description: "Admin panel — katalog, inventory, order, promo, dan pengaturan toko.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const session = await getSession();
  const initialSession: AdminSession | null = session
    ? { id: Number(session.sub), email: session.email, role: session.role }
    : null;

  return (
    <html lang="id" className={`${cormorant.variable} ${lora.variable} h-full`}>
      <body className="min-h-full bg-bg text-text antialiased">
        <RoleProvider initialSession={initialSession}>
          <AdminShell>{children}</AdminShell>
        </RoleProvider>
      </body>
    </html>
  );
}
