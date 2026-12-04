import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { delistFromPlatform } from "../lib/adapters.js";
import { ALL_PLATFORMS, estimatePlatformFee } from "../lib/fees.js";
import { generateShippingLabel, getShippingQuotes } from "../lib/shipping.js";
import { loadLedger, saveLedger } from "../lib/store.js";
import type { DelistOutcome, PlatformId, SaleRecord } from "../lib/types.js";

const PlatformEnum = z.enum(ALL_PLATFORMS);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export default defineTool({
  description:
    "Record a completed sale, immediately auto-delist eBay and flag Depop/Poshmark/Mercari/Grailed for manual delisting, confirm manual delists, and handle shipping using each platform's own prepaid label flow first (with Shippo/EasyPost as optional fallback).",
  effect: "idempotent",
  inputSchema: z.object({
    action: z.enum([
      "record_sale",
      "confirm_manual_delist",
      "quote_shipping",
      "buy_label",
    ]),
    sku: z.string().optional().describe("SKU of sold item"),
    orderId: z.string().optional().describe("Order ID (optional on record_sale; required for buy_label)"),
    platform: PlatformEnum.optional().describe("Platform where sale occurred or manual delist was completed"),
    buyerHandle: z.string().optional(),
    soldPrice: z.number().positive().optional(),
    buyerPaidShipping: z.number().min(0).default(10),
    weightOz: z.number().positive().optional(),
    rateId: z
      .enum(["platform_prepaid", "fallback_usps_ground", "fallback_ups_ground"])
      .default("platform_prepaid")
      .describe("Default is platform_prepaid (eBay Labels, Poshmark/Mercari/Depop/Grailed prepaid labels). Fallback rates are optional Shippo/EasyPost self-ship."),
  }),
  async execute(input, ctx) {
    const now = ctx.now();
    const nowIso = now.toISOString();
    const isEval = ctx.session.purpose === "eval";
    const ledger = await loadLedger(ctx.host.kv, nowIso);

    if (input.action === "quote_shipping") {
      const item = input.sku ? ledger.items[input.sku] : undefined;
      const weight = input.weightOz ?? item?.weightOz ?? 16;
      const platform: PlatformId = input.platform ?? "ebay";
      return {
        ok: true,
        sku: input.sku ?? null,
        platform,
        weightOz: weight,
        quotes: getShippingQuotes(weight, platform),
      };
    }

    if (input.action === "confirm_manual_delist") {
      if (!input.sku || !input.platform) {
        return {
          ok: false,
          error: "sku and platform are required for action='confirm_manual_delist'.",
        };
      }
      const item = ledger.items[input.sku];
      if (!item || !item.listings[input.platform]) {
        return {
          ok: false,
          error: `Listing for SKU '${input.sku}' on '${input.platform}' not found.`,
        };
      }
      item.listings[input.platform] = {
        ...item.listings[input.platform],
        status: "delisted",
        delistedAt: nowIso,
        notes: `Manual delist confirmed by Alec at ${nowIso}.`,
      };
      for (const sale of Object.values(ledger.sales)) {
        if (sale.sku === input.sku) {
          sale.delistActions = sale.delistActions.map((d) =>
            d.platform === input.platform
              ? { ...d, status: "delisted", message: `Manual delist confirmed on ${input.platform}.` }
              : d
          );
        }
      }
      await saveLedger(ctx.host.kv, ledger);
      return {
        ok: true,
        sku: input.sku,
        platform: input.platform,
        status: "delisted",
      };
    }

    if (input.action === "buy_label") {
      if (!input.orderId) {
        return { ok: false, error: "orderId is required for action='buy_label'." };
      }
      const sale = ledger.sales[input.orderId];
      if (!sale) {
        return { ok: false, error: `Order '${input.orderId}' not found.` };
      }
      if (sale.status === "shipped" && sale.trackingNumber) {
        return {
          ok: true,
          deduped: true,
          note: "Label already generated for this order.",
          sale,
        };
      }
      const item = ledger.items[sale.sku];
      const weightOz = input.weightOz ?? item?.weightOz ?? 16;
      const label = generateShippingLabel({
        orderId: sale.orderId,
        platform: sale.platform,
        weightOz,
        rateId: input.rateId,
      });

      sale.carrier = label.carrier;
      sale.service = label.service;
      sale.trackingNumber = label.trackingNumber;
      sale.labelUrl = label.labelUrl;
      sale.shippingLabelCost = label.cost;
      sale.status = "shipped";
      sale.shippedAt = nowIso;

      // For buyer-paid platform prepaid labels (Poshmark/Mercari/Depop), buyer shipping
      // goes straight to the platform for the label so net profit is soldPrice - fee - COGS.
      const buyerShippingRetained =
        label.isPlatformPrepaid && label.cost === 0 ? 0 : sale.buyerPaidShipping;
      sale.netProfit = round2(
        sale.soldPrice +
          buyerShippingRetained -
          sale.platformFee -
          sale.shippingLabelCost -
          sale.costOfGoods
      );

      await saveLedger(ctx.host.kv, ledger);
      return {
        ok: true,
        deduped: false,
        label,
        trackingUploadNote:
          label.isPlatformPrepaid
            ? `Platform prepaid label flow (${label.carrier}): tracking attaches automatically inside ${sale.platform}.`
            : `Optional self-ship fallback: paste tracking ${label.trackingNumber} (${label.carrier}) into ${sale.platform}.`,
        sale,
      };
    }

    // record_sale
    if (!input.sku || !input.platform || input.soldPrice === undefined) {
      return {
        ok: false,
        error: "record_sale requires sku, platform, and soldPrice.",
      };
    }
    const item = ledger.items[input.sku];
    if (!item) {
      return { ok: false, error: `SKU '${input.sku}' not found.` };
    }

    const dedupeKey = `sale:${input.sku}:${input.platform}:${input.orderId ?? "primary"}`;
    const existingOrderId = ledger.idempotency[dedupeKey];
    if (existingOrderId && ledger.sales[existingOrderId]) {
      return {
        ok: true,
        deduped: true,
        sale: ledger.sales[existingOrderId],
        shippingQuotes: getShippingQuotes(item.weightOz, input.platform),
      };
    }

    const orderId = input.orderId ?? `ORD-${String(now.getTime()).slice(-5)}`;
    const feeInfo = estimatePlatformFee({
      platform: input.platform,
      itemPrice: input.soldPrice,
      shippingPrice: input.buyerPaidShipping,
    });

    const delistActions: DelistOutcome[] = [];
    for (const [platKey, listing] of Object.entries(item.listings)) {
      if (platKey === input.platform) {
        item.listings[platKey] = {
          ...listing,
          status: "sold",
          notes: `Sold for $${input.soldPrice} (Order ${orderId}).`,
        };
        continue;
      }
      const { updated, outcome } = await delistFromPlatform({
        listing,
        nowIso,
        isEval,
      });
      item.listings[platKey] = updated;
      delistActions.push(outcome);
    }

    item.status = "sold";
    item.updatedAt = nowIso;

    const quotes = getShippingQuotes(item.weightOz, input.platform);
    const defaultPrepaid = quotes[0];
    const estShipCost = defaultPrepaid.cost;
    const buyerShippingRetained =
      defaultPrepaid.isPlatformPrepaid && estShipCost === 0 ? 0 : input.buyerPaidShipping;
    const netProfit = round2(
      input.soldPrice +
        buyerShippingRetained -
        feeInfo.fee -
        estShipCost -
        item.costOfGoods
    );

    const sale: SaleRecord = {
      orderId,
      sku: item.sku,
      itemTitle: item.title,
      platform: input.platform,
      buyerHandle: input.buyerHandle ?? "buyer",
      soldPrice: input.soldPrice,
      buyerPaidShipping: input.buyerPaidShipping,
      platformFee: feeInfo.fee,
      shippingLabelCost: estShipCost,
      costOfGoods: item.costOfGoods,
      netProfit,
      status: "awaiting_shipment",
      carrier: null,
      service: null,
      trackingNumber: null,
      labelUrl: null,
      soldAt: nowIso,
      shippedAt: null,
      delistActions,
    };

    ledger.sales[orderId] = sale;
    ledger.idempotency[dedupeKey] = orderId;
    await saveLedger(ctx.host.kv, ledger);

    const pendingManualDelists = delistActions.filter(
      (d) => d.status === "pending_manual_delist"
    );

    return {
      ok: true,
      deduped: false,
      sale,
      delistSummary: {
        autoDelistedCount: delistActions.filter((d) => d.status === "delisted").length,
        pendingManualDelistCount: pendingManualDelists.length,
        pendingManualDelists,
      },
      shippingQuotes: quotes,
    };
  },
});
