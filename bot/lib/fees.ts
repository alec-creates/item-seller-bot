import type { PlatformFeeBreakdown, PlatformId } from "./types.js";

export const ALL_PLATFORMS: readonly PlatformId[] = [
  "ebay",
  "depop",
  "poshmark",
  "mercari",
  "grailed",
];

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function estimatePlatformFee(params: {
  platform: PlatformId;
  itemPrice: number;
  shippingPrice: number;
  estimatedTaxRate?: number;
  depopBoosted?: boolean;
}): { fee: number; formula: string } {
  const { platform, itemPrice, shippingPrice, estimatedTaxRate = 0.08, depopBoosted = false } = params;
  const grossWithShip = itemPrice + shippingPrice;
  const estTax = itemPrice * estimatedTaxRate;

  switch (platform) {
    case "ebay": {
      const fee = round2(grossWithShip * 0.1325 + 0.4);
      return {
        fee,
        formula: "13.25% of (item + shipping) + $0.40",
      };
    }
    case "depop": {
      const processing = (grossWithShip + estTax) * 0.033 + 0.45;
      const boost = depopBoosted ? itemPrice * 0.12 : 0;
      return {
        fee: round2(processing + boost),
        formula: depopBoosted
          ? "0% US selling fee + 3.3% + $0.45 processing (incl. est. tax) + 12% Boost"
          : "0% US selling fee + 3.3% + $0.45 Depop Payments processing (on item + shipping + est. tax)",
      };
    }
    case "poshmark": {
      const fee = itemPrice < 15 ? 2.95 : round2(itemPrice * 0.2);
      return {
        fee,
        formula: itemPrice < 15 ? "$2.95 flat fee (<$15)" : "20% flat fee ($15+)",
      };
    }
    case "mercari": {
      const fee = round2(itemPrice * 0.1);
      return {
        fee,
        formula: "10% flat seller fee",
      };
    }
    case "grailed": {
      const commission =
        itemPrice >= 120 ? itemPrice * 0.09 : Math.max(1.99, itemPrice * 0.06);
      const processing = grossWithShip * 0.0349 + 0.49;
      return {
        fee: round2(commission + processing),
        formula:
          itemPrice >= 120
            ? "9% seller fee + 3.49% + $0.49 payment processing"
            : "6% seller fee (min $1.99) + 3.49% + $0.49 payment processing",
      };
    }
  }
}

export function equivalentListPrice(
  platform: PlatformId,
  targetNetBeforeCogs: number,
  shippingPrice: number
): number {
  let low = Math.max(5, targetNetBeforeCogs);
  let high = Math.max(20, targetNetBeforeCogs * 1.6 + 10);
  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2;
    const { fee } = estimatePlatformFee({
      platform,
      itemPrice: mid,
      shippingPrice,
    });
    const net = mid - fee;
    if (net < targetNetBeforeCogs - 1e-6) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return Math.round(high);
}

function categoryFit(platform: PlatformId, category: string): { score: number; reason: string } {
  const c = category.toLowerCase();
  const isSneakers = /sneaker|shoe|boot|jordan|dunk|footwear|new balance|yeezy|nike|adidas|doc marten|dr\.? marten/.test(c);
  const isStreetwear = /streetwear|workwear|carhartt|arc'teryx|arcteryx|stussy|supreme|designer|vintage|90s|y2k|selvedge/.test(c);
  const isApparel = /jacket|hoodie|tee|shirt|denim|jeans|pants|coat|sweater|dress|apparel|clothing|lululemon|patagonia|ralph/.test(c);

  switch (platform) {
    case "ebay":
      return {
        score: isSneakers ? 96 : 92,
        reason: "Largest buyer pool for clothes & shoes, full official API automation, built-in eBay Labels.",
      };
    case "depop":
      return {
        score: isStreetwear ? 95 : isSneakers || isApparel ? 88 : 75,
        reason: "Lowest US fee (0% selling fee, 3.3% + $0.45 processing) and high vintage/streetwear demand; copy-ready draft pack + Depop Shipping.",
      };
    case "poshmark":
      return {
        score: isApparel || isSneakers ? 84 : 65,
        reason: "Strong branded apparel & shoes demand with easy flat-rate prepaid USPS Priority label (up to 5 lbs); price higher to absorb 20% fee.",
      };
    case "mercari":
      return {
        score: isSneakers || isApparel ? 82 : 76,
        reason: "Solid broad buyer base for used clothes & shoes with 10% fee and simple Mercari prepaid labels.",
      };
    case "grailed":
      if (isSneakers || isStreetwear) {
        return {
          score: 89,
          reason: "Strong sneaker, workwear, and streetwear audience (6–9% seller fee + processing); copy-ready draft pack.",
        };
      }
      return {
        score: isApparel ? 58 : 30,
        reason: "Best reserved for sneakers, streetwear, workwear, and designer menswear.",
      };
  }
}

export function rankPlatforms(params: {
  suggestedPrice: number;
  shippingPrice: number;
  costOfGoods: number;
  category: string;
  platforms?: PlatformId[];
}): PlatformFeeBreakdown[] {
  const { suggestedPrice, shippingPrice, costOfGoods, category } = params;
  const targets = params.platforms && params.platforms.length > 0 ? params.platforms : [...ALL_PLATFORMS];

  const ebayBaseline = estimatePlatformFee({
    platform: "ebay",
    itemPrice: suggestedPrice,
    shippingPrice,
  });
  const targetNetBeforeCogs = round2(suggestedPrice - ebayBaseline.fee);

  const rows: PlatformFeeBreakdown[] = targets.map((platform) => {
    const { fee, formula } = estimatePlatformFee({
      platform,
      itemPrice: suggestedPrice,
      shippingPrice,
    });
    const netBeforeCogs = round2(suggestedPrice - fee);
    const netProfit = round2(netBeforeCogs - costOfGoods);
    const roiPercent =
      costOfGoods > 0 ? round2((netProfit / costOfGoods) * 100) : null;
    const fit = categoryFit(platform, category);

    const apiCapability =
      platform === "ebay"
        ? "official_api"
        : platform === "depop"
          ? "private_partner_api_assisted_v1"
          : "assisted_only";

    return {
      platform,
      apiCapability,
      listPrice: suggestedPrice,
      buyerShipping: shippingPrice,
      estimatedFee: fee,
      feeFormula: formula,
      netBeforeCogs,
      netProfit,
      roiPercent,
      equivalentListPriceForTargetNet:
        platform === "ebay"
          ? suggestedPrice
          : equivalentListPrice(platform, targetNetBeforeCogs, shippingPrice),
      fitScore: fit.score,
      rationale: fit.reason,
    };
  });

  return rows.sort((a, b) => {
    const scoreA = a.fitScore * 0.65 + (a.netBeforeCogs / Math.max(1, suggestedPrice)) * 35;
    const scoreB = b.fitScore * 0.65 + (b.netBeforeCogs / Math.max(1, suggestedPrice)) * 35;
    return scoreB - scoreA;
  });
}
