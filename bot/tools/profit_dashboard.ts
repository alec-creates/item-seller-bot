import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { loadLedger } from "../lib/store.js";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export default defineTool({
  description:
    "Summarize current inventory value, realized sales revenue, fees, shipping, net profit, ROI by platform, and open seller action items (pending manual delists, unshipped orders, offers awaiting approval or auto-accept, and open messages).",
  effect: "read",
  inputSchema: z.object({
    includeItemRows: z
      .boolean()
      .default(true)
      .describe("Include per-item inventory and sold rows in the response."),
  }),
  async execute(input, ctx) {
    const ledger = await loadLedger(ctx.host.kv, ctx.now().toISOString());
    const items = Object.values(ledger.items);
    const sales = Object.values(ledger.sales);
    const openInbox = Object.values(ledger.inbox).filter((e) => e.status === "open");

    const activeItems = items.filter((i) => i.status === "listed" || i.status === "draft");
    const activeInventoryCogs = round2(
      activeItems.reduce((sum, i) => sum + i.costOfGoods, 0)
    );
    const activeInventoryEstValue = round2(
      activeItems.reduce((sum, i) => sum + i.targetPrice, 0)
    );

    const grossSales = round2(sales.reduce((sum, s) => sum + s.soldPrice, 0));
    const totalBuyerShipping = round2(
      sales.reduce((sum, s) => sum + s.buyerPaidShipping, 0)
    );
    const totalPlatformFees = round2(sales.reduce((sum, s) => sum + s.platformFee, 0));
    const totalShippingLabels = round2(
      sales.reduce((sum, s) => sum + s.shippingLabelCost, 0)
    );
    const totalSoldCogs = round2(sales.reduce((sum, s) => sum + s.costOfGoods, 0));
    const totalNetProfit = round2(sales.reduce((sum, s) => sum + s.netProfit, 0));
    const overallRoiPercent =
      totalSoldCogs > 0 ? round2((totalNetProfit / totalSoldCogs) * 100) : null;

    const byPlatform: Record<
      string,
      {
        soldCount: number;
        grossSales: number;
        fees: number;
        netProfit: number;
        activeListings: number;
      }
    > = {};

    const ensurePlatform = (p: string) => {
      if (!byPlatform[p]) {
        byPlatform[p] = {
          soldCount: 0,
          grossSales: 0,
          fees: 0,
          netProfit: 0,
          activeListings: 0,
        };
      }
      return byPlatform[p];
    };

    for (const sale of sales) {
      const bucket = ensurePlatform(sale.platform);
      bucket.soldCount += 1;
      bucket.grossSales = round2(bucket.grossSales + sale.soldPrice);
      bucket.fees = round2(bucket.fees + sale.platformFee);
      bucket.netProfit = round2(bucket.netProfit + sale.netProfit);
    }

    const pendingManualDelists: Array<{
      sku: string;
      itemTitle: string;
      platform: string;
      url: string | null;
      externalId: string;
    }> = [];

    for (const item of items) {
      for (const listing of Object.values(item.listings)) {
        if (listing.status === "active") {
          ensurePlatform(listing.platform).activeListings += 1;
        }
        if (listing.status === "pending_manual_delist") {
          pendingManualDelists.push({
            sku: item.sku,
            itemTitle: item.title,
            platform: listing.platform,
            url: listing.url,
            externalId: listing.externalId,
          });
        }
      }
    }

    const unshippedOrders = sales
      .filter((s) => s.status === "awaiting_shipment")
      .map((s) => ({
        orderId: s.orderId,
        sku: s.sku,
        itemTitle: s.itemTitle,
        platform: s.platform,
        soldPrice: s.soldPrice,
        soldAt: s.soldAt,
      }));

    return {
      summary: {
        activeItemCount: activeItems.length,
        activeInventoryCogs,
        activeInventoryEstValue,
        soldCount: sales.length,
        grossSales,
        totalBuyerShipping,
        totalPlatformFees,
        totalShippingLabels,
        totalSoldCogs,
        totalNetProfit,
        overallRoiPercent,
      },
      byPlatform,
      actionQueue: {
        pendingManualDelists,
        unshippedOrders,
        openOffersCount: openInbox.filter((e) => e.kind === "offer").length,
        openMessagesCount: openInbox.filter((e) => e.kind === "message").length,
      },
      ...(input.includeItemRows
        ? {
            activeInventory: activeItems.map((i) => ({
              sku: i.sku,
              title: i.title,
              status: i.status,
              costOfGoods: i.costOfGoods,
              targetPrice: i.targetPrice,
              autoAcceptPrice: i.autoAcceptPrice,
              floorPrice: i.floorPrice,
              activePlatforms: Object.values(i.listings)
                .filter((l) => l.status === "active")
                .map((l) => `${l.platform} ($${l.listedPrice})`),
            })),
            recentSales: sales.map((s) => ({
              orderId: s.orderId,
              sku: s.sku,
              itemTitle: s.itemTitle,
              platform: s.platform,
              soldPrice: s.soldPrice,
              platformFee: s.platformFee,
              shippingLabelCost: s.shippingLabelCost,
              costOfGoods: s.costOfGoods,
              netProfit: s.netProfit,
              status: s.status,
            })),
          }
        : {}),
    };
  },
});
