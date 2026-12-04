import type { PlatformId, ShippingRateQuote } from "./types.js";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function depopPrepaidCost(weightOz: number): { cost: number; tier: string } {
  if (weightOz <= 8) return { cost: 5.49, tier: "XS (under 8 oz)" };
  if (weightOz <= 12) return { cost: 6.49, tier: "S (under 12 oz)" };
  if (weightOz <= 16) return { cost: 7.99, tier: "M (under 1 lb)" };
  if (weightOz <= 32) return { cost: 11.99, tier: "L (under 2 lbs)" };
  return { cost: 14.99, tier: "XL (2+ lbs)" };
}

function mercariPrepaidCost(weightOz: number): { cost: number; service: string } {
  if (weightOz <= 4) return { cost: 4.99, service: "Mercari Prepaid USPS Ground Advantage (<= 4 oz)" };
  if (weightOz <= 8) return { cost: 5.99, service: "Mercari Prepaid USPS Ground Advantage (<= 8 oz)" };
  if (weightOz <= 16) return { cost: 7.39, service: "Mercari Prepaid USPS Ground Advantage (<= 1 lb)" };
  if (weightOz <= 32) return { cost: 9.99, service: "Mercari Prepaid UPS SurePost / USPS (<= 2 lbs)" };
  if (weightOz <= 48) return { cost: 12.99, service: "Mercari Prepaid UPS / USPS (<= 3 lbs)" };
  return { cost: 14.99, service: "Mercari Prepaid UPS Ground (3+ lbs)" };
}

function ebayLabelCost(weightOz: number): number {
  if (weightOz <= 4) return 4.25;
  if (weightOz <= 8) return 4.95;
  if (weightOz <= 12) return 5.75;
  if (weightOz <= 16) return 6.55;
  if (weightOz <= 32) return 8.4;
  if (weightOz <= 48) return 10.25;
  return round2(10.25 + ((weightOz - 48) / 16) * 1.65);
}

export function getPlatformPrepaidQuote(
  platform: PlatformId,
  weightOz: number
): ShippingRateQuote {
  const w = Math.max(1, Math.ceil(weightOz));

  switch (platform) {
    case "ebay":
      return {
        rateId: "platform_prepaid",
        carrier: "eBay Labels (USPS)",
        service: "eBay Labels — USPS Ground Advantage (Commercial)",
        cost: ebayLabelCost(w),
        estimatedDays: "2–5 business days",
        maxWeightOz: 1120,
        isPlatformPrepaid: true,
        recommended: true,
        instructions:
          "Default: Buy discounted eBay Label directly via eBay Seller Hub / Logistics API. Tracking uploads automatically to the order.",
      };
    case "poshmark":
      return {
        rateId: "platform_prepaid",
        carrier: "Poshmark (USPS)",
        service: "Poshmark Prepaid USPS Priority Mail (Flat Rate <= 5 lbs)",
        cost: 0,
        estimatedDays: "1–3 business days",
        maxWeightOz: 80,
        isPlatformPrepaid: true,
        recommended: true,
        instructions:
          "Default: Buyer pays Poshmark's flat ~$7.97 USPS Priority label (up to 5 lbs); Poshmark emails the prepaid PDF automatically ($0 extra seller label cost unless >5 lbs).",
      };
    case "mercari": {
      const m = mercariPrepaidCost(w);
      return {
        rateId: "platform_prepaid",
        carrier: "Mercari Prepaid",
        service: m.service,
        cost: 0,
        estimatedDays: "2–5 business days",
        maxWeightOz: 800,
        isPlatformPrepaid: true,
        recommended: true,
        instructions: `Default: Use Mercari's built-in prepaid label (~$${m.cost} buyer-paid tier, $0 seller postage if buyer pays shipping) for automatic tracking & Shipping Protection.`,
      };
    }
    case "depop": {
      const d = depopPrepaidCost(w);
      return {
        rateId: "platform_prepaid",
        carrier: "Depop Shipping (USPS)",
        service: `Depop Shipping Prepaid USPS — Parcel ${d.tier}`,
        cost: 0,
        estimatedDays: "2–5 business days",
        maxWeightOz: 160,
        isPlatformPrepaid: true,
        recommended: true,
        instructions: `Default: Buyer pays Depop's prepaid USPS label (~$${d.cost} for ${d.tier}); print or scan the QR code from Depop Orders ($0 extra seller label cost).`,
      };
    }
    case "grailed":
      return {
        rateId: "platform_prepaid",
        carrier: "Grailed Labels (USPS/UPS)",
        service: "Grailed Prepaid Label (US Domestic)",
        cost: ebayLabelCost(w),
        estimatedDays: "2–5 business days",
        maxWeightOz: 800,
        isPlatformPrepaid: true,
        recommended: true,
        instructions:
          "Default: Use Grailed Labels when enabled on the listing (auto-uploads tracking and skips fee on shipping). Otherwise use Shippo/EasyPost fallback.",
      };
  }
}

export function getShippingQuotes(
  weightOz: number,
  platform: PlatformId = "ebay"
): ShippingRateQuote[] {
  const w = Math.max(1, Math.ceil(weightOz));
  const prepaid = getPlatformPrepaidQuote(platform, w);

  const fallbackUsps = ebayLabelCost(w);
  const fallbackUps =
    w <= 16 ? 8.95 : w <= 32 ? 10.1 : w <= 48 ? 11.2 : round2(11.2 + ((w - 48) / 16) * 1.35);

  const fallbacks: ShippingRateQuote[] = [
    {
      rateId: "fallback_usps_ground",
      carrier: "USPS (Optional Shippo/EasyPost Fallback)",
      service: "USPS Ground Advantage (Self-Ship)",
      cost: fallbackUsps,
      estimatedDays: "2–5 business days",
      maxWeightOz: 1120,
      isPlatformPrepaid: false,
      recommended: false,
      instructions:
        "Optional fallback if shipping on your own outside the platform's prepaid label flow (requires SHIPPO_API_KEY / EasyPost).",
    },
    {
      rateId: "fallback_ups_ground",
      carrier: "UPS (Optional Shippo/EasyPost Fallback)",
      service: "UPS Ground Commercial (Self-Ship)",
      cost: fallbackUps,
      estimatedDays: "2–5 business days",
      maxWeightOz: 2400,
      isPlatformPrepaid: false,
      recommended: false,
      instructions:
        "Optional fallback for heavier shoes/boots (>3 lbs) when self-shipping outside the platform prepaid label.",
    },
  ];

  return [prepaid, ...fallbacks];
}

export type PurchasedLabel = {
  mode: "platform_prepaid_mock" | "fallback_mock_label";
  isPlatformPrepaid: boolean;
  carrier: string;
  service: string;
  cost: number;
  trackingNumber: string;
  labelUrl: string;
  note: string;
};

export function generateShippingLabel(params: {
  orderId: string;
  platform: PlatformId;
  weightOz: number;
  rateId?: string;
}): PurchasedLabel {
  const quotes = getShippingQuotes(params.weightOz, params.platform);
  const chosen =
    (params.rateId ? quotes.find((q) => q.rateId === params.rateId) : null) ??
    quotes[0];

  const numericSeed = Math.abs(
    params.orderId.split("").reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7)
  )
    .toString()
    .padStart(10, "0")
    .slice(0, 10);

  const isUps = chosen.carrier.includes("UPS") && !chosen.carrier.includes("USPS");
  const trackingNumber = isUps
    ? `1Z999AA1${numericSeed}`
    : `940011189922${numericSeed}`;

  return {
    mode: chosen.isPlatformPrepaid ? "platform_prepaid_mock" : "fallback_mock_label",
    isPlatformPrepaid: chosen.isPlatformPrepaid,
    carrier: chosen.carrier,
    service: chosen.service,
    cost: chosen.cost,
    trackingNumber,
    labelUrl: `https://mock-labels.local/orders/${encodeURIComponent(params.orderId)}/${trackingNumber}.pdf`,
    note: chosen.isPlatformPrepaid
      ? `${chosen.instructions} (Mock preview label until live platform order is connected.)`
      : process.env.SHIPPO_API_KEY
        ? "SHIPPO_API_KEY detected; optional fallback self-ship label ready."
        : "Optional fallback self-ship mock label (platform prepaid labels are the default; connect SHIPPO_API_KEY only if you want self-ship fallback labels).",
  };
}
