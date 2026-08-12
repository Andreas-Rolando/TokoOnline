// PRD §8.3 — harga tampil sudah tax-inclusive; pajak diekstrak, bukan ditambahkan.
// Urutan: subtotal -> diskon -> dasar kena pajak -> harga jual (/1.11) -> DPP nilai lain (x11/12) -> PPN (x12%)
export type TaxBreakdown = {
  subtotal: number;
  discount: number;
  dasarKenaPajak: number;
  hargaJual: number;
  dppNilaiLain: number;
  ppn: number;
};

export function computeTax(subtotal: number, discount: number): TaxBreakdown {
  const dasarKenaPajak = Math.max(0, subtotal - discount);
  const hargaJual = dasarKenaPajak / 1.11;
  const dppNilaiLain = (hargaJual * 11) / 12;
  const ppn = dppNilaiLain * 0.12;
  return { subtotal, discount, dasarKenaPajak, hargaJual, dppNilaiLain, ppn };
}
