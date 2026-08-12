// Pengiriman — PRD_1.md Bagian 9. Berat volumetrik bukan opsional.

export type Dimensions = {
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
};

/** berat_volumetrik_kg = (p × l × t) / 6000 — dikonversi balik ke gram. */
export function volumetricWeightGrams(dims: Dimensions): number {
  const volumetricKg = (dims.lengthCm * dims.widthCm * dims.heightCm) / 6000;
  return Math.ceil(volumetricKg * 1000);
}

/** Berat tertagih = yang lebih besar antara aktual dan volumetrik. */
export function chargeableWeightGrams(dims: Dimensions): number {
  return Math.max(dims.weightGrams, volumetricWeightGrams(dims));
}

/** Jumlahkan dimensi banyak item jadi total berat aktual & volumetrik agregat (dikirim ke aggregator, bukan dihitung manual per PRD — ini hanya estimasi lokal sebelum panggil Biteship). */
export function aggregateChargeableWeightGrams(items: { dims: Dimensions; qty: number }[]): {
  totalActualGrams: number;
  totalVolumetricGrams: number;
  totalChargeableGrams: number;
} {
  let totalActualGrams = 0;
  let totalVolumetricGrams = 0;
  for (const item of items) {
    totalActualGrams += item.dims.weightGrams * item.qty;
    totalVolumetricGrams += volumetricWeightGrams(item.dims) * item.qty;
  }
  return {
    totalActualGrams,
    totalVolumetricGrams,
    totalChargeableGrams: Math.max(totalActualGrams, totalVolumetricGrams),
  };
}

/**
 * Subsidi gratis ongkir berbatas (§9.2). "max_shipping_subsidy_idr" wajib untuk promo free_shipping.
 * Selisih antara tarif kurir dan subsidi ditanggung pembeli.
 */
export function applyFreeShippingSubsidy(
  courierRateIdr: number,
  maxSubsidyIdr: number
): { shippingIdr: number; subsidyIdr: number } {
  const subsidyIdr = Math.min(courierRateIdr, maxSubsidyIdr);
  return { shippingIdr: Math.max(0, courierRateIdr - subsidyIdr), subsidyIdr };
}
