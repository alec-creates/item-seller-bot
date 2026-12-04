import type { HostKvApi, JsonValue } from "@grok/agent-sdk";
import type { LedgerState } from "./types.js";

const LEDGER_KEY = "item-seller:ledger:v2";

function createSeededLedger(nowIso: string): LedgerState {
  return {
    version: 2,
    seeded: true,
    items: {
      "SKU-CAR-J97-L": {
        sku: "SKU-CAR-J97-L",
        title: "Vintage Carhartt J97 Moss Green Detroit Jacket Size L",
        brand: "Carhartt",
        category: "Vintage Streetwear / Workwear Jackets",
        size: "L",
        color: "Moss Green",
        condition: "good",
        weightOz: 42,
        description:
          "Authentic vintage Carhartt J97 Detroit jacket in faded moss green duck canvas with corduroy collar and blanket lining. Natural distressing on cuffs, zipper runs smooth.",
        flaws: "Light fading and minor cuff wear consistent with vintage workwear.",
        photoNotes: "Front, back, blanket lining, leather patch logo, cuff wear close-up, size tag.",
        photoIds: [],
        costOfGoods: 45,
        targetPrice: 235,
        autoAcceptPrice: 215,
        floorPrice: 195,
        status: "listed",
        createdAt: "2026-11-28T16:00:00.000Z",
        updatedAt: nowIso,
        listings: {
          ebay: {
            platform: "ebay",
            mode: "api_mock",
            status: "active",
            externalId: "EBAY-SANDBOX-100421",
            url: "https://sandbox.ebay.com/itm/EBAY-SANDBOX-100421",
            listedPrice: 235,
            shippingPrice: 12,
            title: "Vintage Carhartt J97 Moss Green Detroit Jacket Men's L Blanket Lined Duck",
            description:
              "Vintage Carhartt J97 Detroit Jacket in Moss Green. Size Large. Blanket lined, corduroy collar, smooth zipper. Light cuff fading shown in photos.",
            category: "Men's Coats, Jackets & Vests",
            tags: ["carhartt", "j97", "detroit jacket", "vintage workwear"],
            copyReadyText: null,
            publishedAt: "2026-11-28T16:05:00.000Z",
            delistedAt: null,
            notes: "Published in eBay Sandbox mock mode (free test environment with fake listings and fake money).",
          },
          depop: {
            platform: "depop",
            mode: "assisted_draft",
            status: "active",
            externalId: "DEPOP-ASSIST-CAR-J97",
            url: "https://www.depop.com/products/alec-carhartt-j97-moss-l/",
            listedPrice: 210,
            shippingPrice: 12,
            title: "Vintage Carhartt J97 Moss Green Detroit Jacket L",
            description:
              "Vintage Carhartt J97 Detroit jacket in faded moss green, size L. Blanket lined with corduroy collar, clean zip, light natural fade on cuffs.\n\n#carhartt #detroitjacket #vintageworkwear #y2k #streetwear",
            category: "Men's Outerwear / Jackets",
            tags: ["#carhartt", "#detroitjacket", "#vintageworkwear", "#y2k", "#streetwear"],
            copyReadyText:
              "PRICE: $210 (Depop Shipping XL prepaid USPS)\nBRAND: Carhartt | SIZE: L | CONDITION: Used - Excellent",
            publishedAt: "2026-11-28T16:12:00.000Z",
            delistedAt: null,
            notes: "Manually posted from copy-ready Depop pack.",
          },
          grailed: {
            platform: "grailed",
            mode: "assisted_draft",
            status: "active",
            externalId: "GRAILED-ASSIST-CAR-J97",
            url: "https://www.grailed.com/listings/demo-carhartt-j97-l",
            listedPrice: 232,
            shippingPrice: 14,
            title: "Vintage Carhartt J97 Moss Green Detroit Jacket L",
            description:
              "Vintage Carhartt J97 Moss Green Detroit Jacket, Size L. Blanket lined, clean zip, natural fade.",
            category: "Outerwear > Heavy Coats",
            tags: ["carhartt", "workwear", "detroit"],
            copyReadyText: null,
            publishedAt: "2026-11-28T16:18:00.000Z",
            delistedAt: null,
            notes: "Manually posted from Grailed draft pack.",
          },
        },
      },
      "SKU-DUNK-PND-105": {
        sku: "SKU-DUNK-PND-105",
        title: "Nike Dunk Low Retro Panda Men's Size 10.5",
        brand: "Nike",
        category: "Athletic Shoes / Sneakers",
        size: "10.5",
        color: "Black / White",
        condition: "like_new",
        weightOz: 34,
        description:
          "Clean pair of Nike Dunk Low Retro Panda in Men's 10.5. Crisp midsoles, stars intact on outsole, minimal toebox creasing. No original box.",
        flaws: "Very light toebox creasing from 2–3 wears.",
        photoNotes: "Outer side, inner side, toebox, heel tabs, outsoles, size tag inside tongue.",
        photoIds: [],
        costOfGoods: 52,
        targetPrice: 110,
        autoAcceptPrice: 100,
        floorPrice: 88,
        status: "listed",
        createdAt: "2026-11-30T19:00:00.000Z",
        updatedAt: nowIso,
        listings: {
          ebay: {
            platform: "ebay",
            mode: "api_mock",
            status: "active",
            externalId: "EBAY-SANDBOX-100518",
            url: "https://sandbox.ebay.com/itm/EBAY-SANDBOX-100518",
            listedPrice: 110,
            shippingPrice: 12,
            title: "Nike Dunk Low Retro Panda Black White Men's Size 10.5 Clean Pre-Owned",
            description:
              "Nike Dunk Low Retro Panda Men's 10.5 in like-new condition. Clean midsoles, light creasing, no box.",
            category: "Men's Athletic Shoes",
            tags: ["nike", "dunk low", "panda", "sneakers"],
            copyReadyText: null,
            publishedAt: "2026-11-30T19:04:00.000Z",
            delistedAt: null,
            notes: "Published in eBay Sandbox mock mode.",
          },
          poshmark: {
            platform: "poshmark",
            mode: "assisted_draft",
            status: "active",
            externalId: "POSH-ASSIST-DUNK-105",
            url: "https://poshmark.com/listing/demo-nike-dunk-panda-105",
            listedPrice: 117,
            shippingPrice: 8,
            title: "Nike Dunk Low Retro Panda Men's Size 10.5",
            description:
              "Gently worn Nike Dunk Low Panda in Men's 10.5. Clean midsoles, tons of tread left, minimal creasing. Ships fast with Poshmark USPS Priority label.",
            category: "Men > Shoes > Sneakers",
            tags: ["nike", "dunklow", "sneakers"],
            copyReadyText: null,
            publishedAt: "2026-11-30T19:12:00.000Z",
            delistedAt: null,
            notes: "Manually posted from Poshmark draft pack (fee-adjusted for 20% Poshmark fee).",
          },
          mercari: {
            platform: "mercari",
            mode: "assisted_draft",
            status: "active",
            externalId: "MERCARI-ASSIST-DUNK-105",
            url: "https://www.mercari.com/us/item/m-demo-dunk-105/",
            listedPrice: 104,
            shippingPrice: 12,
            title: "Nike Dunk Low Retro Panda Men's 10.5 Clean",
            description:
              "Like-new Nike Dunk Low Panda 10.5. Clean soles, minimal toebox wear, ships with Mercari prepaid label.",
            category: "Men > Shoes > Athletic",
            tags: ["nike", "dunklow", "panda"],
            copyReadyText: null,
            publishedAt: "2026-11-30T19:15:00.000Z",
            delistedAt: null,
            notes: "Manually posted from Mercari draft pack.",
          },
        },
      },
      "SKU-LEV-501-32": {
        sku: "SKU-LEV-501-32",
        title: "Vintage 90s Levi's 501 Made in USA Straight Jeans 32x32",
        brand: "Levi's",
        category: "Vintage Denim / Jeans",
        size: "32x32",
        color: "Light Wash Blue",
        condition: "good",
        weightOz: 24,
        description:
          "90s Made in USA Levi's 501 button-fly jeans in classic light wash. Clean hems, no crotch blowout.",
        flaws: "Soft vintage fade throughout.",
        photoNotes: "Front, back pockets, leather patch, USA care tag, button fly.",
        photoIds: [],
        costOfGoods: 14,
        targetPrice: 75,
        autoAcceptPrice: 68,
        floorPrice: 58,
        status: "sold",
        createdAt: "2026-11-20T14:00:00.000Z",
        updatedAt: "2026-11-26T18:30:00.000Z",
        listings: {
          ebay: {
            platform: "ebay",
            mode: "api_mock",
            status: "delisted",
            externalId: "EBAY-SANDBOX-100201",
            url: "https://sandbox.ebay.com/itm/EBAY-SANDBOX-100201",
            listedPrice: 75,
            shippingPrice: 9,
            title: "Vintage 90s Levi's 501 Made in USA Jeans 32x32 Light Wash Button Fly",
            description: "90s Levi's 501 Made in USA 32x32 light wash.",
            category: "Men's Jeans",
            tags: ["levis", "501", "vintage denim", "made in usa"],
            copyReadyText: null,
            publishedAt: "2026-11-20T14:05:00.000Z",
            delistedAt: "2026-11-26T18:22:00.000Z",
            notes: "Auto-delisted after Depop sale.",
          },
          depop: {
            platform: "depop",
            mode: "assisted_draft",
            status: "sold",
            externalId: "DEPOP-ASSIST-LEV-501",
            url: "https://www.depop.com/products/alec-levis-501-32x32/",
            listedPrice: 72,
            shippingPrice: 12,
            title: "90s Levi's 501 Made in USA Jeans 32x32",
            description: "90s Made in USA Levi's 501 button fly 32x32.",
            category: "Men's Bottoms / Jeans",
            tags: ["#levis501", "#vintagedenim", "#90s", "#madeinusa", "#jeans"],
            copyReadyText: null,
            publishedAt: "2026-11-20T14:10:00.000Z",
            delistedAt: null,
            notes: "Sold on Depop using Depop Shipping prepaid USPS label.",
          },
        },
      },
    },
    inbox: {
      "MSG-101": {
        id: "MSG-101",
        sku: "SKU-CAR-J97-L",
        platform: "ebay",
        kind: "message",
        buyerHandle: "workwear_collector88",
        receivedAt: "2026-12-03T18:15:00.000Z",
        body: "Hey! Could you share pit-to-pit and length measurements on the Carhartt J97? Any holes in the blanket lining?",
        offerAmount: null,
        listPrice: 235,
        status: "open",
        autoAccepted: false,
        resolutionNote: null,
        resolvedAt: null,
      },
      "OFF-201": {
        id: "OFF-201",
        sku: "SKU-CAR-J97-L",
        platform: "depop",
        kind: "offer",
        buyerHandle: "vintage_kyle",
        receivedAt: "2026-12-03T20:10:00.000Z",
        body: "Buyer sent an offer of $205 on your $210 Depop listing (between $195 floor and $215 auto-accept).",
        offerAmount: 205,
        listPrice: 210,
        status: "open",
        autoAccepted: false,
        resolutionNote: null,
        resolvedAt: null,
      },
      "OFF-202": {
        id: "OFF-202",
        sku: "SKU-DUNK-PND-105",
        platform: "ebay",
        kind: "offer",
        buyerHandle: "deals_hunter_99",
        receivedAt: "2026-12-03T21:05:00.000Z",
        body: "Best Offer received: $70 (listed at $110). Buyer note: 'can pay right now'",
        offerAmount: 70,
        listPrice: 110,
        status: "open",
        autoAccepted: false,
        resolutionNote: null,
        resolvedAt: null,
      },
      "OFF-203": {
        id: "OFF-203",
        sku: "SKU-DUNK-PND-105",
        platform: "mercari",
        kind: "offer",
        buyerHandle: "kickz_marcus",
        receivedAt: "2026-12-03T21:30:00.000Z",
        body: "Buyer sent an offer of $102 on your $104 Mercari listing (at or above your $100 auto-accept price).",
        offerAmount: 102,
        listPrice: 104,
        status: "open",
        autoAccepted: false,
        resolutionNote: null,
        resolvedAt: null,
      },
    },
    sales: {
      "ORD-9001": {
        orderId: "ORD-9001",
        sku: "SKU-LEV-501-32",
        itemTitle: "Vintage 90s Levi's 501 Made in USA Straight Jeans 32x32",
        platform: "depop",
        buyerHandle: "denimhead_sam",
        soldPrice: 72,
        buyerPaidShipping: 12,
        platformFee: 3.41,
        shippingLabelCost: 0,
        costOfGoods: 14,
        netProfit: 54.59,
        status: "shipped",
        carrier: "Depop Shipping (USPS)",
        service: "Depop Shipping Prepaid USPS — Parcel L (under 2 lbs)",
        trackingNumber: "9400111899220014829104",
        labelUrl: "https://mock-labels.local/orders/ORD-9001/9400111899220014829104.pdf",
        soldAt: "2026-11-26T18:20:00.000Z",
        shippedAt: "2026-11-27T15:10:00.000Z",
        delistActions: [
          {
            platform: "ebay",
            mode: "api_mock",
            status: "delisted",
            message: "Auto-withdrew eBay offer EBAY-SANDBOX-100201.",
            url: "https://sandbox.ebay.com/itm/EBAY-SANDBOX-100201",
          },
        ],
      },
    },
    idempotency: {},
  };
}

export async function loadLedger(kv: HostKvApi, nowIso: string): Promise<LedgerState> {
  const existing = await kv.get(LEDGER_KEY);
  if (existing && typeof existing === "object" && !Array.isArray(existing)) {
    return existing as unknown as LedgerState;
  }
  const seeded = createSeededLedger(nowIso);
  await kv.put(LEDGER_KEY, seeded as unknown as JsonValue);
  return seeded;
}

export async function saveLedger(kv: HostKvApi, ledger: LedgerState): Promise<void> {
  await kv.put(LEDGER_KEY, ledger as unknown as JsonValue);
}

export function generateSku(brand: string, title: string, now: Date): string {
  const clean = (s: string) =>
    s
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "")
      .slice(0, 4);
  const b = clean(brand) || "ITEM";
  const t = clean(title) || "GEN";
  const suffix = String(now.getTime()).slice(-4);
  return `SKU-${b}-${t}-${suffix}`;
}
