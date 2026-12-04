import type { ComparableSale, ItemCondition } from "./types.js";

type CompEntry = {
  keywords: string[];
  category: string;
  comps: ComparableSale[];
};

const MOCK_COMP_CATALOG: CompEntry[] = [
  {
    keywords: ["carhartt", "detroit", "j97", "j01", "work jacket", "chore"],
    category: "Vintage Streetwear / Workwear Jackets",
    comps: [
      { title: "Vintage Carhartt J97 Moss Green Detroit Jacket Size L", platform: "ebay", soldPrice: 235, shippingPrice: 12, condition: "good", soldDaysAgo: 3 },
      { title: "Carhartt Detroit Blanket Lined Duck Jacket Distressed L", platform: "depop", soldPrice: 215, shippingPrice: 10, condition: "good", soldDaysAgo: 5 },
      { title: "90s Carhartt Detroit Canvas Jacket Made in USA Large", platform: "grailed", soldPrice: 255, shippingPrice: 14, condition: "good", soldDaysAgo: 8 },
      { title: "Carhartt J01 Black Detroit Jacket Vintage Faded L", platform: "poshmark", soldPrice: 210, shippingPrice: 8, condition: "fair", soldDaysAgo: 11 },
      { title: "Carhartt Detroit Jacket Brown Duck Corduroy Collar L", platform: "mercari", soldPrice: 220, shippingPrice: 11, condition: "good", soldDaysAgo: 14 },
    ],
  },
  {
    keywords: ["nike", "dunk", "jordan", "sb", "sneaker", "air max", "yeezy", "new balance", "adidas", "samba"],
    category: "Athletic Shoes / Sneakers",
    comps: [
      { title: "Nike Dunk Low Retro Panda Men's Size 10.5 Gently Used", platform: "ebay", soldPrice: 92, shippingPrice: 13, condition: "like_new", soldDaysAgo: 2 },
      { title: "Nike SB Dunk Low Classic Green Size 10.5 w/ Box", platform: "grailed", soldPrice: 128, shippingPrice: 14, condition: "like_new", soldDaysAgo: 4 },
      { title: "Nike Dunk Low Grey Fog Size 10.5 Clean", platform: "depop", soldPrice: 96, shippingPrice: 11, condition: "good", soldDaysAgo: 6 },
      { title: "Nike Dunk Low Men's 10.5 Preowned Clean", platform: "mercari", soldPrice: 86, shippingPrice: 12, condition: "good", soldDaysAgo: 9 },
      { title: "Nike Dunk Low Panda 10.5 Great Condition", platform: "poshmark", soldPrice: 108, shippingPrice: 8, condition: "like_new", soldDaysAgo: 11 },
    ],
  },
  {
    keywords: ["levi", "501", "505", "550", "selvedge", "denim", "jeans"],
    category: "Vintage Denim / Jeans",
    comps: [
      { title: "Vintage 90s Levi's 501 Made in USA 32x32 Light Wash", platform: "ebay", soldPrice: 74, shippingPrice: 9, condition: "good", soldDaysAgo: 2 },
      { title: "90s Levis 501 Button Fly Straight Jeans 32x32", platform: "depop", soldPrice: 68, shippingPrice: 8, condition: "good", soldDaysAgo: 4 },
      { title: "Levi's 501 Vintage Fade Red Tab 32x32", platform: "poshmark", soldPrice: 79, shippingPrice: 8, condition: "good", soldDaysAgo: 7 },
      { title: "Vintage Levi's 501 Distressed Denim 32x32", platform: "mercari", soldPrice: 62, shippingPrice: 8, condition: "fair", soldDaysAgo: 10 },
      { title: "Levis 501 USA Button Fly 32x32", platform: "grailed", soldPrice: 88, shippingPrice: 12, condition: "like_new", soldDaysAgo: 15 },
    ],
  },
  {
    keywords: ["arcteryx", "arc'teryx", "beta", "patagonia", "north face", "shell", "gore-tex", "fleece"],
    category: "Outdoor / Technical Outerwear",
    comps: [
      { title: "Arc'teryx Beta LT Gore-Tex Jacket Men's M Black", platform: "ebay", soldPrice: 310, shippingPrice: 12, condition: "like_new", soldDaysAgo: 3 },
      { title: "Arc'teryx Beta Shell Jacket Size M Great Shape", platform: "grailed", soldPrice: 335, shippingPrice: 15, condition: "like_new", soldDaysAgo: 5 },
      { title: "Arcteryx Beta AR Goretex Mens Medium", platform: "depop", soldPrice: 295, shippingPrice: 10, condition: "good", soldDaysAgo: 7 },
      { title: "Arc'teryx Beta Jacket M Preowned", platform: "poshmark", soldPrice: 325, shippingPrice: 8, condition: "good", soldDaysAgo: 11 },
    ],
  },
  {
    keywords: ["boot", "doc marten", "dr marten", "timberland", "blundstone", "red wing", "loafer", "heel"],
    category: "Boots & Casual Shoes",
    comps: [
      { title: "Dr. Martens 1460 Black Smooth Leather Boots Size 10", platform: "ebay", soldPrice: 84, shippingPrice: 14, condition: "good", soldDaysAgo: 2 },
      { title: "Doc Martens 1460 Lace-Up Combat Boots Size 10", platform: "depop", soldPrice: 78, shippingPrice: 12, condition: "good", soldDaysAgo: 5 },
      { title: "Dr Martens 1460 Black Leather Boots Gently Worn", platform: "poshmark", soldPrice: 92, shippingPrice: 8, condition: "like_new", soldDaysAgo: 7 },
      { title: "Doc Martens 1460 Boots Men 10", platform: "mercari", soldPrice: 75, shippingPrice: 12, condition: "good", soldDaysAgo: 9 },
    ],
  },
  {
    keywords: ["tee", "t-shirt", "band", "single stitch", "stussy", "supreme", "hoodie", "sweatshirt", "ralph", "lululemon"],
    category: "Streetwear & Used Apparel Tops",
    comps: [
      { title: "Vintage 90s Single Stitch Graphic Tee Size L Faded Black", platform: "depop", soldPrice: 54, shippingPrice: 6, condition: "good", soldDaysAgo: 2 },
      { title: "90s Vintage Graphic T-Shirt USA Made Large", platform: "ebay", soldPrice: 48, shippingPrice: 6, condition: "good", soldDaysAgo: 4 },
      { title: "Vintage Streetwear Heavyweight Tee Size L", platform: "grailed", soldPrice: 62, shippingPrice: 8, condition: "like_new", soldDaysAgo: 6 },
      { title: "Vintage 90s Graphic Tee Size L", platform: "poshmark", soldPrice: 52, shippingPrice: 8, condition: "good", soldDaysAgo: 9 },
      { title: "Vintage Distressed Single Stitch Tee L", platform: "mercari", soldPrice: 44, shippingPrice: 6, condition: "fair", soldDaysAgo: 10 },
    ],
  },
];

const CONDITION_MULTIPLIER: Record<ItemCondition, number> = {
  new_with_tags: 1.22,
  new_without_tags: 1.12,
  like_new: 1.05,
  good: 1.0,
  fair: 0.82,
};

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

export type CompsLookupResult = {
  source: "ebay_browse_live" | "mock_sold_catalog";
  sourceNote: string;
  matchedCategory: string;
  comps: ComparableSale[];
  stats: {
    lowSoldPrice: number;
    medianSoldPrice: number;
    highSoldPrice: number;
    avgShipping: number;
    recommendedListPrice: number;
    suggestedAutoAcceptPrice: number;
    quickSalePrice: number;
    suggestedFloorPrice: number;
  };
};

export async function lookupComps(params: {
  query: string;
  brand?: string;
  category?: string;
  condition: ItemCondition;
  allowLiveApi?: boolean;
}): Promise<CompsLookupResult> {
  const { query, brand, category, condition, allowLiveApi = false } = params;
  const searchText = `${brand ?? ""} ${query} ${category ?? ""}`.toLowerCase();

  const ebayToken = process.env.EBAY_APP_ACCESS_TOKEN;
  if (allowLiveApi && ebayToken) {
    try {
      const apiBase =
        process.env.EBAY_ENV === "production"
          ? "https://api.ebay.com"
          : "https://api.sandbox.ebay.com";
      const endpoint = `${apiBase}/buy/browse/v1/item_summary/search?q=${encodeURIComponent(
        `${brand ?? ""} ${query}`.trim()
      )}&limit=8`;
      const res = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${ebayToken}`,
          "X-EBAY-C-MARKETPLACE-ID": process.env.EBAY_MARKETPLACE_ID ?? "EBAY_US",
        },
      });
      if (res.ok) {
        const data = (await res.json()) as {
          itemSummaries?: Array<{
            title?: string;
            price?: { value?: string };
            shippingOptions?: Array<{ shippingCost?: { value?: string } }>;
          }>;
        };
        const liveComps: ComparableSale[] = (data.itemSummaries ?? [])
          .filter((item) => item.price?.value)
          .slice(0, 6)
          .map((item, idx) => ({
            title: item.title ?? query,
            platform: "ebay",
            soldPrice: Math.round(Number(item.price?.value ?? 50)),
            shippingPrice: Math.round(
              Number(item.shippingOptions?.[0]?.shippingCost?.value ?? 10)
            ),
            condition,
            soldDaysAgo: idx + 1,
          }));

        if (liveComps.length > 0) {
          return summarizeComps(
            "ebay_browse_live",
            "Live active eBay Browse API listings (note: eBay 90-day sold history via Marketplace Insights API requires Limited Release approval).",
            category ?? "eBay Active Listings",
            liveComps,
            condition
          );
        }
      }
    } catch {
      // Fall through cleanly to mock comps if live call fails.
    }
  }

  let bestEntry: CompEntry | null = null;
  let bestScore = 0;

  for (const entry of MOCK_COMP_CATALOG) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (searchText.includes(kw)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  if (bestEntry) {
    return summarizeComps(
      "mock_sold_catalog",
      "Mock comparable sold dataset for used clothes & shoes (no live eBay/comps credentials configured yet).",
      category || bestEntry.category,
      bestEntry.comps,
      condition
    );
  }

  const basePrice = searchText.includes("jacket") || searchText.includes("coat")
    ? 95
    : searchText.includes("shoe") || searchText.includes("boot") || searchText.includes("sneaker")
      ? 85
      : searchText.includes("hoodie") || searchText.includes("jeans") || searchText.includes("pants")
        ? 55
        : 40;
  const label = `${brand ? brand + " " : ""}${query}`.trim();
  const syntheticComps: ComparableSale[] = [
    { title: `${label} - Pre-owned Good`, platform: "ebay", soldPrice: Math.round(basePrice * 0.94), shippingPrice: 8, condition: "good", soldDaysAgo: 3 },
    { title: `${label} - Clean Condition`, platform: "depop", soldPrice: Math.round(basePrice * 1.0), shippingPrice: 7, condition: "good", soldDaysAgo: 5 },
    { title: `${label} - Gently Used`, platform: "poshmark", soldPrice: Math.round(basePrice * 1.1), shippingPrice: 8, condition: "like_new", soldDaysAgo: 7 },
    { title: `${label} - Used`, platform: "mercari", soldPrice: Math.round(basePrice * 0.88), shippingPrice: 8, condition: "fair", soldDaysAgo: 11 },
  ];

  return summarizeComps(
    "mock_sold_catalog",
    "Synthetic mock comps (item outside seeded clothes/shoes catalog; connect eBay Browse / Marketplace Insights or third-party comps API for live market prices).",
    category || "Used Clothes & Shoes",
    syntheticComps,
    condition
  );
}

function summarizeComps(
  source: "ebay_browse_live" | "mock_sold_catalog",
  sourceNote: string,
  matchedCategory: string,
  comps: ComparableSale[],
  condition: ItemCondition
): CompsLookupResult {
  const prices = comps.map((c) => c.soldPrice);
  const lowSoldPrice = Math.min(...prices);
  const highSoldPrice = Math.max(...prices);
  const medianSoldPrice = Math.round(median(prices));
  const avgShipping = Math.round(
    comps.reduce((acc, c) => acc + c.shippingPrice, 0) / comps.length
  );
  const condAdjusted = Math.round(medianSoldPrice * CONDITION_MULTIPLIER[condition]);
  const recommendedListPrice = Math.round(condAdjusted * 1.08);
  const suggestedAutoAcceptPrice = Math.round(recommendedListPrice * 0.9);
  const quickSalePrice = Math.round(condAdjusted * 0.92);
  const suggestedFloorPrice = Math.round(condAdjusted * 0.82);

  return {
    source,
    sourceNote,
    matchedCategory,
    comps,
    stats: {
      lowSoldPrice,
      medianSoldPrice,
      highSoldPrice,
      avgShipping,
      recommendedListPrice,
      suggestedAutoAcceptPrice,
      quickSalePrice,
      suggestedFloorPrice,
    },
  };
}
