import type {
  DelistOutcome,
  InventoryItem,
  ItemCondition,
  PlatformId,
  PlatformListing,
} from "./types.js";

const EBAY_CONDITION_MAP: Record<ItemCondition, string> = {
  new_with_tags: "NEW",
  new_without_tags: "NEW_OTHER",
  like_new: "LIKE_NEW",
  good: "USED_GOOD",
  fair: "USED_ACCEPTABLE",
};

const DEPOP_CONDITION_MAP: Record<ItemCondition, string> = {
  new_with_tags: "Brand new",
  new_without_tags: "Brand new",
  like_new: "Like new",
  good: "Used - Excellent",
  fair: "Used - Fair",
};

const MERCARI_CONDITION_MAP: Record<ItemCondition, string> = {
  new_with_tags: "New",
  new_without_tags: "Like new",
  like_new: "Like new",
  good: "Good",
  fair: "Fair",
};

const GRAILED_CONDITION_MAP: Record<ItemCondition, string> = {
  new_with_tags: "New/Never Worn",
  new_without_tags: "New/Never Worn",
  like_new: "Gently Used",
  good: "Used",
  fair: "Very Worn",
};

function buildHashtags(item: InventoryItem, maxCount: number): string[] {
  const raw = [
    item.brand,
    ...item.category.split(/[/,&\s]+/),
    item.color,
    item.title.toLowerCase().includes("vintage") ? "vintage" : "",
    "streetwear",
    "resale",
  ]
    .map((s) => s.toLowerCase().replace(/[^a-z0-9]/g, ""))
    .filter((s) => s.length >= 3);

  const unique: string[] = [];
  for (const tag of raw) {
    if (!unique.includes(tag)) unique.push(tag);
    if (unique.length >= maxCount) break;
  }
  return unique.map((t) => `#${t}`);
}

function buildAssistedCopyPack(params: {
  platform: PlatformId;
  item: InventoryItem;
  title: string;
  description: string;
  price: number;
  shippingPrice: number;
  tags: string[];
}): string {
  const { platform, item, title, description, price, shippingPrice, tags } = params;

  if (platform === "depop") {
    const depopCond = DEPOP_CONDITION_MAP[item.condition];
    const shippingTier =
      item.weightOz <= 8
        ? "XS (under 8 oz)"
        : item.weightOz <= 12
          ? "S (under 12 oz)"
          : item.weightOz <= 16
            ? "M (under 1 lb)"
            : item.weightOz <= 32
              ? "L (under 2 lbs)"
              : "XL (2+ lbs)";
    return [
      `=== DEPOP COPY-READY DRAFT (${item.sku}) ===`,
      `${title}`,
      ``,
      `${description}`,
      item.flaws ? `Flaws: ${item.flaws}` : "",
      `Size: ${item.size} | Color: ${item.color}`,
      ``,
      tags.slice(0, 5).join(" "),
      ``,
      `Depop App Fields:`,
      `- Brand: ${item.brand}`,
      `- Category: ${item.category}`,
      `- Size: ${item.size}`,
      `- Condition: ${depopCond}`,
      `- Price: $${price}`,
      `- Shipping: Select "Depop Shipping" prepaid USPS label — Parcel ${shippingTier}`,
    ]
      .filter((line) => line !== undefined)
      .join("\n");
  }

  if (platform === "poshmark") {
    const isNwt = item.condition === "new_with_tags" ? "Yes (NWT)" : "No (Pre-owned)";
    return [
      `=== POSHMARK COPY-READY DRAFT (${item.sku}) ===`,
      `Title (max 80 chars): ${title.slice(0, 80)}`,
      ``,
      `Description:`,
      `${description}`,
      item.flaws ? `Condition / Flaws: ${item.flaws}` : "",
      `Size: ${item.size} | Color: ${item.color}`,
      `Fast shipping with Poshmark USPS Priority Mail!`,
      ``,
      `Poshmark App Fields:`,
      `- Brand: ${item.brand}`,
      `- Category: ${item.category}`,
      `- Size: ${item.size} | Color: ${item.color}`,
      `- New With Tags: ${isNwt}`,
      `- Listing Price: $${price} (fee-adjusted for Poshmark's 20% fee)`,
      `- Shipping: Automatic Poshmark flat-rate USPS Priority label (buyer-paid ~$7.97, up to 5 lbs — no rate shopping needed)`,
    ]
      .filter(Boolean)
      .join("\n");
  }

  if (platform === "mercari") {
    const mercariCond = MERCARI_CONDITION_MAP[item.condition];
    const weightTier =
      item.weightOz <= 8
        ? "8 oz (USPS Ground Advantage)"
        : item.weightOz <= 16
          ? "1 lb (USPS Ground Advantage)"
          : item.weightOz <= 32
            ? "2 lbs (UPS SurePost / USPS)"
            : item.weightOz <= 48
              ? "3 lbs (UPS / USPS)"
              : `${Math.ceil(item.weightOz / 16)} lbs (UPS Ground)`;
    const plainTags = tags.slice(0, 3).map((t) => t.replace(/^#/, ""));
    return [
      `=== MERCARI COPY-READY DRAFT (${item.sku}) ===`,
      `Title (max 80 chars): ${title.slice(0, 80)}`,
      ``,
      `Description:`,
      `${description}`,
      item.flaws ? `Flaws: ${item.flaws}` : "",
      `Size: ${item.size} | Color: ${item.color}`,
      ``,
      `Mercari App Fields:`,
      `- Brand: ${item.brand} | Size: ${item.size} | Color: ${item.color}`,
      `- Condition: ${mercariCond}`,
      `- 3 Tags: ${plainTags.join(", ")}`,
      `- Price: $${price} (Mercari 10% seller fee)`,
      `- Shipping: Select "Mercari Prepaid Label" — ${weightTier} (buyer pays shipping)`,
    ]
      .filter(Boolean)
      .join("\n");
  }

  // Grailed (sneakers & streetwear)
  const grailedCond = GRAILED_CONDITION_MAP[item.condition];
  return [
    `=== GRAILED COPY-READY DRAFT (${item.sku}) ===`,
    `Item Name: ${title.slice(0, 60)}`,
    ``,
    `Description:`,
    `${description}`,
    item.flaws ? `Flaws / Wear: ${item.flaws}` : "",
    `Size: ${item.size} | Color: ${item.color}`,
    `Open to reasonable offers. Ships fast with tracking.`,
    ``,
    `Grailed App Fields:`,
    `- Designer / Brand: ${item.brand}`,
    `- Category: ${item.category}`,
    `- Size: ${item.size} | Color: ${item.color}`,
    `- Condition: ${grailedCond}`,
    `- Price: $${price} (+ $${shippingPrice} shipping — select Grailed Label if offered for US domestic)`,
    `- Tags: ${tags.slice(0, 5).map((t) => t.replace(/^#/, "")).join(", ")}`,
  ]
    .filter(Boolean)
    .join("\n");
}

export async function publishToPlatform(params: {
  item: InventoryItem;
  platform: PlatformId;
  listedPrice: number;
  shippingPrice: number;
  customTitle?: string;
  customDescription?: string;
  nowIso: string;
  isEval: boolean;
}): Promise<PlatformListing> {
  const {
    item,
    platform,
    listedPrice,
    shippingPrice,
    customTitle,
    customDescription,
    nowIso,
    isEval,
  } = params;

  const title = (customTitle ?? item.title).slice(0, platform === "ebay" || platform === "poshmark" || platform === "mercari" ? 80 : 120);
  const description = customDescription ?? item.description;
  const tags = buildHashtags(item, 5);

  if (platform === "ebay") {
    const ebayEnv = process.env.EBAY_ENV === "production" ? "production" : "sandbox";
    const hasEbayCreds =
      !isEval &&
      Boolean(
        process.env.EBAY_USER_ACCESS_TOKEN &&
          process.env.EBAY_MERCHANT_LOCATION_KEY &&
          process.env.EBAY_FULFILLMENT_POLICY_ID &&
          process.env.EBAY_PAYMENT_POLICY_ID &&
          process.env.EBAY_RETURN_POLICY_ID
      );

    if (hasEbayCreds) {
      const apiBase =
        ebayEnv === "production"
          ? "https://api.ebay.com"
          : "https://api.sandbox.ebay.com";
      const token = process.env.EBAY_USER_ACCESS_TOKEN as string;
      const headers = {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "Content-Language": "en-US",
      };

      const invRes = await fetch(
        `${apiBase}/sell/inventory/v1/inventory_item/${encodeURIComponent(item.sku)}`,
        {
          method: "PUT",
          headers,
          body: JSON.stringify({
            availability: { shipToLocationAvailability: { quantity: 1 } },
            condition: EBAY_CONDITION_MAP[item.condition],
            product: {
              title,
              description,
              aspects: {
                Brand: [item.brand],
                Size: [item.size],
                Color: [item.color],
              },
            },
          }),
        }
      );

      if (!invRes.ok) {
        const errText = await invRes.text();
        throw new Error(`eBay Inventory API PUT failed (${invRes.status}): ${errText.slice(0, 200)}`);
      }

      const offerRes = await fetch(`${apiBase}/sell/inventory/v1/offer`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          sku: item.sku,
          marketplaceId: process.env.EBAY_MARKETPLACE_ID ?? "EBAY_US",
          format: "FIXED_PRICE",
          availableQuantity: 1,
          listingDescription: description,
          merchantLocationKey: process.env.EBAY_MERCHANT_LOCATION_KEY,
          pricingSummary: {
            price: { value: listedPrice.toFixed(2), currency: "USD" },
          },
          listingPolicies: {
            fulfillmentPolicyId: process.env.EBAY_FULFILLMENT_POLICY_ID,
            paymentPolicyId: process.env.EBAY_PAYMENT_POLICY_ID,
            returnPolicyId: process.env.EBAY_RETURN_POLICY_ID,
          },
        }),
      });

      if (!offerRes.ok) {
        const errText = await offerRes.text();
        throw new Error(`eBay createOffer failed (${offerRes.status}): ${errText.slice(0, 200)}`);
      }
      const offerJson = (await offerRes.json()) as { offerId: string };

      const pubRes = await fetch(
        `${apiBase}/sell/inventory/v1/offer/${encodeURIComponent(offerJson.offerId)}/publish`,
        { method: "POST", headers }
      );
      if (!pubRes.ok) {
        const errText = await pubRes.text();
        throw new Error(`eBay publishOffer failed (${pubRes.status}): ${errText.slice(0, 200)}`);
      }
      const pubJson = (await pubRes.json()) as { listingId?: string };
      const listingId = pubJson.listingId ?? offerJson.offerId;
      const webBase =
        ebayEnv === "production"
          ? "https://www.ebay.com"
          : "https://sandbox.ebay.com";

      return {
        platform: "ebay",
        mode: "api_live",
        status: "active",
        externalId: listingId,
        url: `${webBase}/itm/${listingId}`,
        listedPrice,
        shippingPrice,
        title,
        description,
        category: item.category,
        tags,
        copyReadyText: null,
        publishedAt: nowIso,
        delistedAt: null,
        notes:
          ebayEnv === "sandbox"
            ? `Published to eBay Sandbox (free test environment with fake listings and money; offerId=${offerJson.offerId}).`
            : `Published live to eBay Production via Sell Inventory API (offerId=${offerJson.offerId}).`,
      };
    }

    const mockId = `EBAY-SANDBOX-${item.sku.replace(/[^A-Z0-9]/g, "").slice(-6)}`;
    return {
      platform: "ebay",
      mode: "api_mock",
      status: "active",
      externalId: mockId,
      url: `https://sandbox.ebay.com/itm/${mockId}`,
      listedPrice,
      shippingPrice,
      title,
      description,
      category: item.category,
      tags,
      copyReadyText: null,
      publishedAt: nowIso,
      delistedAt: null,
      notes:
        "Published in eBay Sandbox mock mode (eBay Sandbox is eBay's free test environment with fake listings and fake money; add EBAY_USER_ACCESS_TOKEN and policy IDs to hit live Sandbox, then switch EBAY_ENV=production when ready).",
    };
  }

  // Depop (private Partner API only), Poshmark, Mercari, Grailed: honest copy-ready draft packs.
  const copyReadyText = buildAssistedCopyPack({
    platform,
    item,
    title,
    description,
    price: listedPrice,
    shippingPrice,
    tags,
  });

  const externalId = `${platform.toUpperCase()}-DRAFT-${item.sku.replace(/[^A-Z0-9]/g, "").slice(-6)}`;
  const notes =
    platform === "depop"
      ? "Depop's Selling API (partnerapi.depop.com) is private/partner-only. Copy and paste this draft pack into Depop, then save the live URL so I can alert you to delist if it sells elsewhere."
      : `${platform.charAt(0).toUpperCase() + platform.slice(1)} has no public listing API. Copy and paste this draft pack, then save the live URL for instant delist alerts.`;

  return {
    platform,
    mode: "assisted_draft",
    status: "draft",
    externalId,
    url: null,
    listedPrice,
    shippingPrice,
    title,
    description,
    category: item.category,
    tags,
    copyReadyText,
    publishedAt: null,
    delistedAt: null,
    notes,
  };
}

export async function delistFromPlatform(params: {
  listing: PlatformListing;
  nowIso: string;
  isEval: boolean;
}): Promise<{ updated: PlatformListing; outcome: DelistOutcome }> {
  const { listing, nowIso, isEval } = params;

  if (listing.status === "delisted" || listing.status === "sold") {
    return {
      updated: listing,
      outcome: {
        platform: listing.platform,
        mode: listing.mode,
        status: "already_inactive",
        message: `${listing.platform} listing ${listing.externalId} was already ${listing.status}.`,
        url: listing.url,
      },
    };
  }

  if (listing.platform === "ebay" && (listing.mode === "api_live" || listing.mode === "api_mock")) {
    const canCallLive =
      !isEval && listing.mode === "api_live" && Boolean(process.env.EBAY_USER_ACCESS_TOKEN);

    if (canCallLive) {
      const apiBase =
        process.env.EBAY_ENV === "production"
          ? "https://api.ebay.com"
          : "https://api.sandbox.ebay.com";
      await fetch(
        `${apiBase}/sell/inventory/v1/offer/${encodeURIComponent(listing.externalId)}/withdraw`,
        {
          method: "POST",
          headers: { Authorization: `Bearer ${process.env.EBAY_USER_ACCESS_TOKEN}` },
        }
      );
    }

    const updated: PlatformListing = {
      ...listing,
      status: "delisted",
      delistedAt: nowIso,
      notes: canCallLive
        ? `Auto-withdrawn via eBay Inventory API at ${nowIso}.`
        : `Auto-delisted in eBay Sandbox mock mode at ${nowIso}.`,
    };
    return {
      updated,
      outcome: {
        platform: listing.platform,
        mode: listing.mode,
        status: "delisted",
        message: `Auto-delisted on eBay (${listing.externalId}).`,
        url: listing.url,
      },
    };
  }

  if (listing.status === "draft") {
    const updated: PlatformListing = {
      ...listing,
      status: "delisted",
      delistedAt: nowIso,
      notes: "Unpublished local draft archived automatically when item sold.",
    };
    return {
      updated,
      outcome: {
        platform: listing.platform,
        mode: listing.mode,
        status: "delisted",
        message: `Archived local ${listing.platform} draft (never went live).`,
        url: listing.url,
      },
    };
  }

  const updated: PlatformListing = {
    ...listing,
    status: "pending_manual_delist",
    notes: `ACTION REQUIRED: Item sold elsewhere — manually mark sold or delete on ${listing.platform}, then confirm.`,
  };

  return {
    updated,
    outcome: {
      platform: listing.platform,
      mode: listing.mode,
      status: "pending_manual_delist",
      message: `MANUAL DELIST REQUIRED on ${listing.platform}: open ${listing.url ?? listing.externalId} and mark sold/delete to prevent overselling, then confirm delist.`,
      url: listing.url,
    },
  };
}
