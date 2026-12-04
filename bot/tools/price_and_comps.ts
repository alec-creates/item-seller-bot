import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { lookupComps } from "../lib/comps.js";
import { ALL_PLATFORMS, rankPlatforms } from "../lib/fees.js";

const PlatformEnum = z.enum(ALL_PLATFORMS);
const ConditionEnum = z.enum([
  "new_with_tags",
  "new_without_tags",
  "like_new",
  "good",
  "fair",
]);

export default defineTool({
  description:
    "Look up comparable sold items, compute suggested list/quick-sale/floor prices, and rank resale platforms by net payout after fees and category demand.",
  effect: "read",
  inputSchema: z.object({
    query: z.string().min(2).describe("Item keywords (e.g., 'Carhartt J97 Detroit jacket L')"),
    brand: z.string().optional().describe("Brand name if known"),
    category: z.string().optional().describe("Item category (e.g., 'Vintage Streetwear', 'Electronics')"),
    condition: ConditionEnum.default("good").describe("Item condition"),
    costOfGoods: z.number().min(0).default(0).describe("What Alec paid for the item (USD)"),
    shippingPrice: z.number().min(0).optional().describe("Expected buyer-paid shipping (USD)"),
    platforms: z
      .array(PlatformEnum)
      .optional()
      .describe("Optional subset of platforms to compare (defaults to all supported platforms)"),
  }),
  async execute(input, ctx) {
    const isEval = ctx.session.purpose === "eval";
    const compResult = await lookupComps({
      query: input.query,
      brand: input.brand,
      category: input.category,
      condition: input.condition,
      allowLiveApi: !isEval,
    });

    const shipping = input.shippingPrice ?? compResult.stats.avgShipping;
    const rankings = rankPlatforms({
      suggestedPrice: compResult.stats.recommendedListPrice,
      shippingPrice: shipping,
      costOfGoods: input.costOfGoods,
      category: compResult.matchedCategory,
      platforms: input.platforms,
    });

    const topPlatforms = rankings.slice(0, 2).map((r) => r.platform);

    return {
      source: compResult.source,
      sourceNote: compResult.sourceNote,
      matchedCategory: compResult.matchedCategory,
      pricing: {
        ...compResult.stats,
        estimatedBuyerShipping: shipping,
        costOfGoods: input.costOfGoods,
      },
      comparableSales: compResult.comps,
      platformComparison: rankings,
      recommendedPrimaryPlatforms: topPlatforms,
    };
  },
});
