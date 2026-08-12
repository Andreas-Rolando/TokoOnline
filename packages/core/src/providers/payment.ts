// Payment provider — PRD_1.md §3.4, §11 (Midtrans Snap), §13 (webhook idempotent, signature wajib).
// Interface pluggable: MockPaymentProvider untuk dev tanpa kredensial, MidtransSnapProvider
// siap pakai begitu server_key/client_key sandbox diisi lewat modul Pembayaran admin.

import { createHash } from "node:crypto";

export type CreateTransactionInput = {
  orderId: number;
  orderNumber: string;
  grandTotalIdr: number;
  customerEmail: string;
  customerName: string;
  customerPhone?: string;
  /** detik sampai transaksi kedaluwarsa — harus SAMA PERSIS dengan TTL reservasi stok (§3.2) */
  expirySeconds: number;
  items: { id: string; name: string; price: number; quantity: number }[];
};

export type CreateTransactionResult = {
  gatewayReference: string;
  redirectUrl?: string;
  token?: string;
  raw: unknown;
};

export type WebhookNotification = {
  gatewayReference: string;
  orderNumber: string;
  status: "pending" | "settled" | "failed" | "expired" | "refunded";
  method: string;
  grossAmountIdr: number;
  paidAt?: Date;
  raw: unknown;
};

export interface PaymentProvider {
  readonly name: string;
  createTransaction(input: CreateTransactionInput): Promise<CreateTransactionResult>;
  /** Verifikasi signature webhook. Jangan pernah percaya payload tanpa ini. */
  verifyWebhookSignature(payload: Record<string, unknown>): boolean;
  parseWebhookNotification(payload: Record<string, unknown>): WebhookNotification;
}

// ─────────────────────────────────────────────────────────────
// Midtrans Snap — https://docs.midtrans.com/docs/snap-snap-integration-guide
// ─────────────────────────────────────────────────────────────

export type MidtransConfig = {
  serverKey: string;
  clientKey: string;
  environment: "sandbox" | "production";
};

function midtransBaseUrl(env: "sandbox" | "production") {
  return env === "production"
    ? "https://app.midtrans.com/snap/v1"
    : "https://app.sandbox.midtrans.com/snap/v1";
}

export class MidtransSnapProvider implements PaymentProvider {
  readonly name = "midtrans";
  constructor(private config: MidtransConfig) {}

  async createTransaction(input: CreateTransactionInput): Promise<CreateTransactionResult> {
    const auth = Buffer.from(`${this.config.serverKey}:`).toString("base64");
    const res = await fetch(`${midtransBaseUrl(this.config.environment)}/transactions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        transaction_details: {
          order_id: input.orderNumber,
          gross_amount: input.grandTotalIdr,
        },
        customer_details: {
          email: input.customerEmail,
          first_name: input.customerName,
          phone: input.customerPhone,
        },
        item_details: input.items,
        expiry: {
          unit: "second",
          duration: input.expirySeconds,
        },
      }),
    });
    if (!res.ok) {
      throw new Error(`MIDTRANS_CREATE_TRANSACTION_FAILED: ${res.status} ${await res.text()}`);
    }
    const data = (await res.json()) as { token: string; redirect_url: string };
    return {
      gatewayReference: input.orderNumber,
      redirectUrl: data.redirect_url,
      token: data.token,
      raw: data,
    };
  }

  /** Signature = SHA512(order_id + status_code + gross_amount + ServerKey) — dokumen Midtrans. */
  verifyWebhookSignature(payload: Record<string, unknown>): boolean {
    const { order_id, status_code, gross_amount, signature_key } = payload as Record<string, string>;
    if (!order_id || !status_code || !gross_amount || !signature_key) return false;
    const expected = createHash("sha512")
      .update(`${order_id}${status_code}${gross_amount}${this.config.serverKey}`)
      .digest("hex");
    return expected === signature_key;
  }

  parseWebhookNotification(payload: Record<string, unknown>): WebhookNotification {
    const p = payload as Record<string, string>;
    const statusMap: Record<string, WebhookNotification["status"]> = {
      capture: "settled",
      settlement: "settled",
      pending: "pending",
      deny: "failed",
      cancel: "failed",
      expire: "expired",
      refund: "refunded",
      partial_refund: "refunded",
    };
    return {
      gatewayReference: p.order_id,
      orderNumber: p.order_id,
      status: statusMap[p.transaction_status] ?? "pending",
      method: p.payment_type,
      grossAmountIdr: Math.round(Number(p.gross_amount)),
      paidAt: p.settlement_time ? new Date(p.settlement_time.replace(" ", "T") + "Z") : undefined,
      raw: payload,
    };
  }
}

// ─────────────────────────────────────────────────────────────
// Mock provider — untuk dev lokal tanpa kredensial sandbox.
// ─────────────────────────────────────────────────────────────

export class MockPaymentProvider implements PaymentProvider {
  readonly name = "mock";

  async createTransaction(input: CreateTransactionInput): Promise<CreateTransactionResult> {
    return {
      gatewayReference: input.orderNumber,
      // orderNumber contains literal "/" (format INV/20260811/0001, order-number.ts) — must be
      // percent-encoded so it lands in a single [orderNumber] path segment, not 404 as multiple.
      redirectUrl: `/mock-payment/${encodeURIComponent(input.orderNumber)}`,
      token: `mock-token-${input.orderNumber}`,
      raw: { mock: true, ...input },
    };
  }

  verifyWebhookSignature(): boolean {
    return true;
  }

  parseWebhookNotification(payload: Record<string, unknown>): WebhookNotification {
    return {
      gatewayReference: String(payload.orderNumber),
      orderNumber: String(payload.orderNumber),
      status: (payload.status as WebhookNotification["status"]) ?? "settled",
      method: String(payload.method ?? "qris"),
      grossAmountIdr: Number(payload.grossAmountIdr ?? 0),
      paidAt: new Date(),
      raw: payload,
    };
  }
}
