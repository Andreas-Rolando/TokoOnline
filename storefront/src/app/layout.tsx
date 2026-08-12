import type { Metadata } from "next";
import { Cormorant_Garamond, Lora } from "next/font/google";
import { CartProvider } from "@/lib/cart-context";
import { Header } from "@/components/header";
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
  title: "NDOOO — Everyday pieces, elevated",
  description:
    "NDOOO — kaos, hoodie, jaket, dan basic wear yang dijahit rapi. Dikirim ke seluruh Indonesia.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${cormorant.variable} ${lora.variable} h-full`}>
      <body className="min-h-full flex flex-col bg-bg text-text antialiased">
        <CartProvider>
          <Header />
          <main className="flex-1 flex flex-col">{children}</main>
        </CartProvider>
      </body>
    </html>
  );
}
