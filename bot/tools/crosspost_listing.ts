import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { publishToPlatform } from "../lib/adapters.js";
import { ALL_PLATFORMS, equivalentListPrice, estimatePlatformFee } from "../lib/fees.js";
import { loadLedger, saveLedger } from "../lib/store.js";
import type { PlatformId, PlatformListing } from "../lib/types.js";

const PlatformEnum = z.enum(ALL_PLATFORMS);

function defaultPlatformsForItem(category: string, brand: string): PlatformId[] {
  const text = `${category} ${brand}`.toLowerCase();
  const isSneakersOrStreetwear =
    /sneaker|shoe|dunk|jordan|yeezy|carhartt|arc'teryx|arcteryx|stussy|supreme|streetwear|workwear|designer|vintage/.test(
      text
    );
  return isSneakersOrStreetwear
    ? ["ebay", "depop", "poshmark", "mercari", "grailed"]
    : ["ebay", "depop", "poshmark", "mercari"];
}

export default defineTool({
  description:
    "Cross-post a canonical inventory SKU to eBay (official API / Sandbox mock) and assisted platforms (Depop, Poshmark, Mercari, Grailed copy-ready draft packs), or mark an assisted draft live with its posted URL.",
  effect: "idempotent",
  inputSchema: z.object({
    action: z
      .enum(["crosspost", "mark_manual_live"])
      .default("crosspost")
      .describe("crosspost creates/publishes listings; mark_manual_live records a live URL after Alec pastes a draft pack."),
    sku: z.string().describe("Inventory SKU to cross-post"),
    platforms: z
      .array(PlatformEnum)
      .optional()
      .describe("Target platforms (defaults to eBay, Depop, Poshmark, Mercari, plus Grailed for sneakers/streetwear)"),
    platform: PlatformEnum.optional().describe("Single platform for action='mark_manual_live'"),
    liveUrl: z.string().optional().describe("Live listing URL for action='mark_manual_live'"),
    shippingPrice: z.number().min(0).default(10).describe("Estimated buyer shipping charge (USD)"),
    feeAdjustPricing: z
      .boolean()
      .default(true)
      .describe("Adjust each platform's list price so Alec nets roughly the same payout across different fee rates."),
    priceOverrides: z
      .record(z.string(), z.number().positive())
      .optional()
      .describe("Optional explicit per-platform list prices, e.g. { ebay: 110, depop: 98, poshmark: 117 }"),
    forceRepublish: z.boolean().default(false),
  }),
  async execute(input, ctx) {
    const nowIso = ctx.now().toISOString();
    const isEval = ctx.session.purpose === "eval";
    const ledger = await loadLedger(ctx.host.kv, nowIso);
    const item = ledger.items[input.sku];

    if (!item) {
      return { ok: false, error: `SKU '${input.sku}' not found in inventory.` };
    }
    if (item.status === "sold") {
      return {
        ok: false,
        error: `SKU '${input.sku}' is already marked sold and cannot be cross-posted.`,
      };
    }

    if (input.action === "mark_manual_live") {
      if (!input.platform) {
        return { ok: false, error: "platform is required for action='mark_manual_live'." };
      }
      const existing = item.listings[input.platform];
      if (!existing) {
        return {
          ok: false,
          error: `No draft listing found for SKU '${input.sku}' on '${input.platform}'. Run action='crosspost' first.`,
        };
      }
      const updated: PlatformListing = {
        ...existing,
        status: "active",
        url: input.liveUrl ?? existing.url,
        publishedAt: existing.publishedAt ?? nowIso,
        notes: `Confirmed live on ${input.platform} at ${nowIso}. Tracked for manual delist alerts when sold elsewhere.`,
      };
      item.listings[input.platform] = updated;
      item.status = "listed";
      item.updatedAt = nowIso;
      await saveLedger(ctx.host.kv, ledger);
      return { ok: true, sku: item.sku, listing: updated };
    }

    const targets: PlatformId[] =
      input.platforms && input.platforms.length > 0
        ? input.platforms
        : defaultPlatformsForItem(item.category, item.brand);

    const ebayBaseline = estimatePlatformFee({
      platform: "ebay",
      itemPrice: item.targetPrice,
      shippingPrice: input.shippingPrice,
    });
    const targetNet = item.targetPrice - ebayBaseline.fee;

    const results: Array<{
      platform: PlatformId;
      deduped: boolean;
      listing: PlatformListing;
      estimatedFee: number;
      estimatedNetBeforeCogs: number;
    }> = [];

    for (const platform of targets) {
      const existing = item.listings[platform];
      const dedupeKey = `crosspost:${item.sku}:${platform}`;

      if (
        existing &&
        !input.forceRepublish &&
        (existing.status === "active" || existing.status === "draft") &&
        ledger.idempotency[dedupeKey]
      ) {
        const feeInfo = estimatePlatformFee({
          platform,
          itemPrice: existing.listedPrice,
          shippingPrice: existing.shippingPrice,
        });
        results.push({
          platform,
          deduped: true,
          listing: existing,
          estimatedFee: feeInfo.fee,
          estimatedNetBeforeCogs: Math.round((existing.listedPrice - feeInfo.fee) * 100) / 100,
        });
        continue;
      }

      const overridePrice = input.priceOverrides?.[platform];
      const listedPrice =
        overridePrice ??
        (input.feeAdjustPricing && platform !== "ebay"
          ? equivalentListPrice(platform, targetNet, input.shippingPrice)
          : item.targetPrice);

      const listing = await publishToPlatform({
        item,
        platform,
        listedPrice,
        shippingPrice: input.shippingPrice,
        nowIso,
        isEval,
      });

      item.listings[platform] = listing;
      ledger.idempotency[dedupeKey] = listing.externalId;

      if (listing.status === "active") {
        item.status = "listed";
      }

      const feeInfo = estimatePlatformFee({
        platform,
        itemPrice: listing.listedPrice,
        shippingPrice: listing.shippingPrice,
      });

      results.push({
        platform,
        deduped: false,
        listing,
        estimatedFee: feeInfo.fee,
        estimatedNetBeforeCogs: Math.round((listing.listedPrice - feeInfo.fee) * 100) / 100,
      });
    }

    item.updatedAt = nowIso;
    await saveLedger(ctx.host.kv, ledger);

    return {
      ok: true,
      sku: item.sku,
      itemStatus: item.status,
      results,
    };
  },
});
