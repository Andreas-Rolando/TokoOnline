// Kalkulasi PPN — PRD_1.md Bagian 8.
// Harga tax-inclusive. Pajak diekstrak dari harga, bukan ditambahkan.
// Urutan wajib: diskon dulu, pajak belakangan (§8.3). Hitung per baris, bulatkan per baris, baru jumlahkan (§8.3 "Pembulatan").

export type TaxClass = "standard" | "luxury" | "exempt";

export type TaxSettings = {
  is_pkp: boolean;
  npwp?: string | null;
  nominal_rate_percent: number; // 12
  dpp_factor_numerator: number; // 11
  dpp_factor_denominator: number; // 12
  price_display_mode: "inclusive" | "exclusive";
  shipping_is_taxable: boolean;
};

export type TaxableLine = {
  /** dasar_kena_pajak baris ini = (harga varian * qty) - diskon baris, dalam rupiah */
  taxableAmountIdr: number;
  taxClass: TaxClass;
};

export type LineTaxResult = {
  /** harga jual (DPP dasar, sebelum faktor nilai lain) */
  hargaJualIdr: number;
  /** DPP nilai lain (hanya relevan utk standard; sama dgn hargaJualIdr utk luxury) */
  dppIdr: number;
  ppnIdr: number;
};

/**
 * Rate efektif atas dasar_kena_pajak, per kelas pajak.
 * standard : nominal% × (numerator/denominator) → default 12% × 11/12 = 11%
 * luxury   : nominal% penuh (barang mewah, PMK 131/2024)
 * exempt   : 0
 */
function effectiveRate(taxClass: TaxClass, settings: TaxSettings): number {
  const nominal = settings.nominal_rate_percent / 100;
  if (taxClass === "exempt") return 0;
  if (taxClass === "luxury") return nominal;
  return nominal * (settings.dpp_factor_numerator / settings.dpp_factor_denominator);
}

/** Hitung pajak untuk satu baris order. Kalau is_pkp = false, semua nol (§14.A). */
export function calcLineTax(line: TaxableLine, settings: TaxSettings): LineTaxResult {
  if (!settings.is_pkp || line.taxClass === "exempt") {
    return { hargaJualIdr: line.taxableAmountIdr, dppIdr: 0, ppnIdr: 0 };
  }

  const rate = effectiveRate(line.taxClass, settings);
  const hargaJualIdr = Math.round(line.taxableAmountIdr / (1 + rate));

  if (line.taxClass === "luxury") {
    const ppnIdr = Math.round(hargaJualIdr * (settings.nominal_rate_percent / 100));
    return { hargaJualIdr, dppIdr: hargaJualIdr, ppnIdr };
  }

  const dppIdr = Math.round(
    hargaJualIdr * (settings.dpp_factor_numerator / settings.dpp_factor_denominator)
  );
  const ppnIdr = Math.round(dppIdr * (settings.nominal_rate_percent / 100));
  return { hargaJualIdr, dppIdr, ppnIdr };
}

export type OrderTaxInput = {
  lines: TaxableLine[];
  shippingIdr: number;
  settings: TaxSettings;
};

export type OrderTaxResult = {
  lineResults: LineTaxResult[];
  /** total PPN, dijumlahkan dari tiap baris (sudah dibulatkan per baris) */
  totalPpnIdr: number;
  /** PPN atas ongkir, kalau shipping_is_taxable */
  shippingPpnIdr: number;
};

export function calcOrderTax(input: OrderTaxInput): OrderTaxResult {
  const lineResults = input.lines.map((line) => calcLineTax(line, input.settings));
  const totalPpnIdr = lineResults.reduce((sum, r) => sum + r.ppnIdr, 0);

  let shippingPpnIdr = 0;
  if (input.settings.is_pkp && input.settings.shipping_is_taxable && input.shippingIdr > 0) {
    const shippingLine = calcLineTax(
      { taxableAmountIdr: input.shippingIdr, taxClass: "standard" },
      input.settings
    );
    shippingPpnIdr = shippingLine.ppnIdr;
  }

  return { lineResults, totalPpnIdr, shippingPpnIdr };
}

export const DEFAULT_TAX_SETTINGS: TaxSettings = {
  is_pkp: false,
  nominal_rate_percent: 12,
  dpp_factor_numerator: 11,
  dpp_factor_denominator: 12,
  price_display_mode: "inclusive",
  shipping_is_taxable: true,
};
