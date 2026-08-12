import Link from "next/link";
import { Container } from "./container";

export function Footer() {
  return (
    <div className="border-t border-divider bg-surface mt-5">
      <Container className="py-9 grid gap-6" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
        <div>
          <div className="font-heading font-semibold italic text-[22px] mb-2">NDOOO</div>
          <p className="text-xs text-text/65 m-0">
            PT NDOOO Retail Indonesia. Jl. Sudirman No. 1, Jakarta. NIB 1234567890123.
          </p>
        </div>
        <div>
          <h6 className="mb-2.5">Belanja</h6>
          <div className="flex flex-col gap-1.5 text-[13px]">
            <Link href="/collection/new" className="text-text no-underline hover:text-accent">
              New Arrival
            </Link>
            <Link href="/collection/sale" className="text-text no-underline hover:text-accent">
              Sale
            </Link>
            <Link href="/collection/preorder" className="text-text no-underline hover:text-accent">
              Pre-Order
            </Link>
          </div>
        </div>
        <div>
          <h6 className="mb-2.5">Bantuan</h6>
          <div className="flex flex-col gap-1.5 text-[13px]">
            <Link href="/lacak-pesanan" className="text-text no-underline hover:text-accent">
              Lacak Pesanan
            </Link>
            <a href="#" className="text-text no-underline hover:text-accent">
              Kebijakan Retur
            </a>
            <a href="#" className="text-text no-underline hover:text-accent">
              Syarat &amp; Ketentuan
            </a>
            <a href="#" className="text-text no-underline hover:text-accent">
              Kebijakan Privasi
            </a>
          </div>
        </div>
        <div>
          <h6 className="mb-2.5">Kontak</h6>
          <div className="flex flex-col gap-1.5 text-[13px] text-text/80">
            <span>hello@ndooo.co.id</span>
            <span>WhatsApp: +62 812-0000-0000</span>
          </div>
        </div>
      </Container>
      <div className="border-t border-divider text-center py-3.5 text-[11px] text-text/50">
        © 2026 NDOOO. Semua hak dilindungi.
      </div>
    </div>
  );
}
