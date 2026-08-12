import { prisma } from "@ndooo/db";
import { PaymentProviders, ShippingProviders } from "@ndooo/core";

export async function getPaymentProvider(): Promise<PaymentProviders.PaymentProvider> {
  const config = await prisma.paymentGatewayConfig.findUnique({ where: { provider: "midtrans" } });
  if (config?.isActive && config.serverKey && config.clientKey) {
    return new PaymentProviders.MidtransSnapProvider({
      serverKey: config.serverKey,
      clientKey: config.clientKey,
      environment: config.environment as "sandbox" | "production",
    });
  }
  return new PaymentProviders.MockPaymentProvider();
}

export async function getShippingProvider(): Promise<ShippingProviders.ShippingProvider> {
  const config = await prisma.shippingProviderConfig.findUnique({ where: { provider: "biteship" } });
  if (config?.isActive && config.apiKey) {
    return new ShippingProviders.BiteshipProvider({ apiKey: config.apiKey });
  }
  return new ShippingProviders.MockShippingProvider();
}
