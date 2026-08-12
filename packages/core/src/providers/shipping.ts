// Shipping provider — PRD_1.md §9.3 (Biteship). Kirim dimensi tiap item ke aggregator,
// jangan jumlahkan manual. Interface pluggable: MockShippingProvider untuk dev tanpa API key.

export type ShippingOrigin = {
  areaId: string; // ID wilayah Biteship
  postalCode: string;
};

export type ShippingDestination = {
  areaId: string;
  postalCode: string;
};

export type RateItem = {
  name: string;
  value: number; // harga barang (utk asuransi), idr
  weightGrams: number;
  quantity: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
};

export type ShippingRate = {
  courierCode: string;
  courierName: string;
  serviceCode: string;
  serviceName: string;
  costIdr: number;
  etaText: string;
};

export type CreateShipmentInput = {
  orderId: number;
  orderNumber: string;
  origin: ShippingOrigin;
  destination: ShippingDestination;
  courierCode: string;
  serviceCode: string;
  items: RateItem[];
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
};

export type CreatedShipment = {
  trackingNumber: string | null;
  courierCode: string;
  serviceCode: string;
  raw: unknown;
};

export interface ShippingProvider {
  readonly name: string;
  getRates(
    origin: ShippingOrigin,
    destination: ShippingDestination,
    items: RateItem[]
  ): Promise<ShippingRate[]>;
  createShipment(input: CreateShipmentInput): Promise<CreatedShipment>;
}

// ─────────────────────────────────────────────────────────────
// Biteship — https://biteship.com/id/docs/api
// ─────────────────────────────────────────────────────────────

export type BiteshipConfig = {
  apiKey: string;
};

export class BiteshipProvider implements ShippingProvider {
  readonly name = "biteship";
  private baseUrl = "https://api.biteship.com/v1";
  constructor(private config: BiteshipConfig) {}

  private headers() {
    return {
      "Content-Type": "application/json",
      Authorization: this.config.apiKey,
    };
  }

  async getRates(
    origin: ShippingOrigin,
    destination: ShippingDestination,
    items: RateItem[]
  ): Promise<ShippingRate[]> {
    const res = await fetch(`${this.baseUrl}/rates/couriers`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        origin_postal_code: origin.postalCode,
        destination_postal_code: destination.postalCode,
        couriers: "jne,jnt,sicepat,anteraja,ninja,gosend,grab,paxel",
        items: items.map((item) => ({
          name: item.name,
          value: item.value,
          weight: item.weightGrams,
          quantity: item.quantity,
          length: item.lengthCm,
          width: item.widthCm,
          height: item.heightCm,
        })),
      }),
    });
    if (!res.ok) throw new Error(`BITESHIP_RATES_FAILED: ${res.status} ${await res.text()}`);
    const data = (await res.json()) as {
      pricing: Array<{
        courier_code: string;
        courier_name: string;
        courier_service_code: string;
        courier_service_name: string;
        price: number;
        duration: string;
      }>;
    };
    return data.pricing.map((p) => ({
      courierCode: p.courier_code,
      courierName: p.courier_name,
      serviceCode: p.courier_service_code,
      serviceName: p.courier_service_name,
      costIdr: p.price,
      etaText: p.duration,
    }));
  }

  async createShipment(input: CreateShipmentInput): Promise<CreatedShipment> {
    const res = await fetch(`${this.baseUrl}/orders`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({
        reference_id: input.orderNumber,
        origin_postal_code: input.origin.postalCode,
        destination_postal_code: input.destination.postalCode,
        destination_contact_name: input.recipientName,
        destination_contact_phone: input.recipientPhone,
        destination_address: input.recipientAddress,
        courier_company: input.courierCode,
        courier_type: input.serviceCode,
        items: input.items.map((item) => ({
          name: item.name,
          value: item.value,
          weight: item.weightGrams,
          quantity: item.quantity,
        })),
      }),
    });
    if (!res.ok) throw new Error(`BITESHIP_CREATE_ORDER_FAILED: ${res.status} ${await res.text()}`);
    const data = (await res.json()) as { courier?: { waybill_id?: string } };
    return {
      trackingNumber: data.courier?.waybill_id ?? null,
      courierCode: input.courierCode,
      serviceCode: input.serviceCode,
      raw: data,
    };
  }
}

// ─────────────────────────────────────────────────────────────
// Mock provider — 2 opsi flat rate untuk dev lokal, mirip yang sudah ada di storefront.
// ─────────────────────────────────────────────────────────────

export class MockShippingProvider implements ShippingProvider {
  readonly name = "mock";

  async getRates(): Promise<ShippingRate[]> {
    return [
      {
        courierCode: "jne",
        courierName: "JNE",
        serviceCode: "reg",
        serviceName: "REG",
        costIdr: 22000,
        etaText: "3-4 hari kerja",
      },
      {
        courierCode: "jne",
        courierName: "JNE",
        serviceCode: "yes",
        serviceName: "YES (Yakin Esok Sampai)",
        costIdr: 35000,
        etaText: "1-2 hari kerja",
      },
    ];
  }

  async createShipment(input: CreateShipmentInput): Promise<CreatedShipment> {
    return {
      trackingNumber: `MOCK${input.orderNumber.replace(/\D/g, "")}`,
      courierCode: input.courierCode,
      serviceCode: input.serviceCode,
      raw: { mock: true },
    };
  }
}
