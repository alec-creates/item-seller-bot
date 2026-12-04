import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { ALL_PLATFORMS, estimatePlatformFee } from "../lib/fees.js";
import { loadLedger, saveLedger } from "../lib/store.js";
import type { InboxEntry, InventoryItem, OfferTier } from "../lib/types.js";

const PlatformEnum = z.enum(ALL_PLATFORMS);

function evaluateOffer(entry: InboxEntry, item: InventoryItem | undefined): {
  tier: OfferTier;
  aboveFloor: boolean;
  meetsAutoAccept: boolean;
  estimatedNetProfit: number;
  suggestedAction: string;
} | null {
  if (entry.kind !== "offer" || entry.offerAmount === null) return null;

  const { fee } = estimatePlatformFee({
    platform: entry.platform,
    itemPrice: entry.offerAmount,
    shippingPrice: item?.listings[entry.platform]?.shippingPrice ?? 10,
  });
  const costOfGoods = item?.costOfGoods ?? 0;
  const netProfit = Math.round((entry.offerAmount - fee - costOfGoods) * 100) / 100;
  const autoAcceptPrice = item?.autoAcceptPrice ?? item?.targetPrice ?? entry.offerAmount;
  const floorPrice = item?.floorPrice ?? autoAcceptPrice;

  if (entry.offerAmount >= autoAcceptPrice) {
    return {
      tier: "auto_accept",
      aboveFloor: true,
      meetsAutoAccept: true,
      estimatedNetProfit: netProfit,
      suggestedAction: `Auto-accept (offer $${entry.offerAmount} >= auto-accept price $${autoAcceptPrice})`,
    };
  }

  if (entry.offerAmount >= floorPrice) {
    return {
      tier: "needs_approval",
      aboveFloor: true,
      meetsAutoAccept: false,
      estimatedNetProfit: netProfit,
      suggestedAction: `Needs Alec's approval ($${entry.offerAmount} is between floor $${floorPrice} and auto-accept $${autoAcceptPrice})`,
    };
  }

  return {
    tier: "below_floor",
    aboveFloor: false,
    meetsAutoAccept: false,
    estimatedNetProfit: netProfit,
    suggestedAction: `Below floor ($${entry.offerAmount} < $${floorPrice}) — counter near $${autoAcceptPrice} or decline`,
  };
}

export default defineTool({
  description:
    "View and handle buyer messages and offers using Alec's 3-tier pricing rule: offers >= autoAcceptPrice are accepted automatically; offers between floorPrice and autoAcceptPrice are surfaced for Alec's approval; offers below floorPrice are blocked unless explicitly overridden.",
  effect: (input) => (input.action === "list" ? "read" : "write"),
  inputSchema: z.object({
    action: z.enum([
      "list",
      "ingest",
      "process_auto_accepts",
      "reply",
      "accept_offer",
      "counter_offer",
      "decline_offer",
    ]),
    statusFilter: z.enum(["open", "all"]).default("open"),
    entryId: z.string().optional().describe("Inbox entry ID (e.g., MSG-101, OFF-201)"),
    replyText: z.string().optional().describe("Reply message or buyer note"),
    counterAmount: z.number().positive().optional().describe("Counter-offer dollar amount"),
    overrideFloor: z
      .boolean()
      .default(false)
      .describe("Must be true only after Alec explicitly approves accepting an offer below floorPrice."),
    sku: z.string().optional(),
    platform: PlatformEnum.optional(),
    kind: z.enum(["message", "offer"]).optional(),
    buyerHandle: z.string().optional(),
    body: z.string().optional(),
    offerAmount: z.number().positive().optional(),
  }),
  async execute(input, ctx) {
    const now = ctx.now();
    const nowIso = now.toISOString();
    const ledger = await loadLedger(ctx.host.kv, nowIso);

    if (input.action === "list") {
      const entries = Object.values(ledger.inbox)
        .filter((e) => input.statusFilter === "all" || e.status === "open")
        .map((e) => {
          const item = ledger.items[e.sku];
          return {
            ...e,
            itemTitle: item?.title ?? "Unknown item",
            targetPrice: item?.targetPrice ?? null,
            autoAcceptPrice: item?.autoAcceptPrice ?? null,
            floorPrice: item?.floorPrice ?? null,
            offerAnalysis: evaluateOffer(e, item),
          };
        });

      return { count: entries.length, entries };
    }

    if (input.action === "process_auto_accepts") {
      const autoAccepted: InboxEntry[] = [];
      const needsApproval: InboxEntry[] = [];
      const belowFloor: InboxEntry[] = [];

      for (const entry of Object.values(ledger.inbox)) {
        if (entry.status !== "open" || entry.kind !== "offer" || entry.offerAmount === null) {
          continue;
        }
        const item = ledger.items[entry.sku];
        const analysis = evaluateOffer(entry, item);
        if (!analysis) continue;

        if (analysis.tier === "auto_accept") {
          entry.status = "accepted";
          entry.autoAccepted = true;
          entry.resolutionNote = `Auto-accepted $${entry.offerAmount} (>= auto-accept $${item?.autoAcceptPrice}).`;
          entry.resolvedAt = nowIso;
          autoAccepted.push(entry);
        } else if (analysis.tier === "needs_approval") {
          needsApproval.push(entry);
        } else {
          belowFloor.push(entry);
        }
      }

      if (autoAccepted.length > 0) {
        await saveLedger(ctx.host.kv, ledger);
      }

      return {
        ok: true,
        autoAcceptedCount: autoAccepted.length,
        autoAccepted,
        needsApprovalCount: needsApproval.length,
        needsApproval: needsApproval.map((e) => ({
          id: e.id,
          sku: e.sku,
          platform: e.platform,
          buyerHandle: e.buyerHandle,
          offerAmount: e.offerAmount,
          autoAcceptPrice: ledger.items[e.sku]?.autoAcceptPrice ?? null,
          floorPrice: ledger.items[e.sku]?.floorPrice ?? null,
        })),
        belowFloorCount: belowFloor.length,
        belowFloor: belowFloor.map((e) => ({
          id: e.id,
          sku: e.sku,
          platform: e.platform,
          buyerHandle: e.buyerHandle,
          offerAmount: e.offerAmount,
          floorPrice: ledger.items[e.sku]?.floorPrice ?? null,
        })),
      };
    }

    if (input.action === "ingest") {
      if (!input.sku || !input.platform || !input.kind || !input.buyerHandle || !input.body) {
        return {
          ok: false,
          error: "ingest requires sku, platform, kind, buyerHandle, and body.",
        };
      }
      const item = ledger.items[input.sku];
      const prefix = input.kind === "offer" ? "OFF" : "MSG";
      const id = `${prefix}-${String(now.getTime()).slice(-4)}`;
      const entry: InboxEntry = {
        id,
        sku: input.sku,
        platform: input.platform,
        kind: input.kind,
        buyerHandle: input.buyerHandle,
        receivedAt: nowIso,
        body: input.body,
        offerAmount: input.offerAmount ?? null,
        listPrice: item?.listings[input.platform]?.listedPrice ?? item?.targetPrice ?? null,
        status: "open",
        autoAccepted: false,
        resolutionNote: null,
        resolvedAt: null,
      };

      const analysis = evaluateOffer(entry, item);
      if (analysis && analysis.tier === "auto_accept") {
        entry.status = "accepted";
        entry.autoAccepted = true;
        entry.resolutionNote = `Auto-accepted on arrival: $${entry.offerAmount} >= auto-accept price $${item?.autoAcceptPrice}.`;
        entry.resolvedAt = nowIso;
      }

      ledger.inbox[id] = entry;
      await saveLedger(ctx.host.kv, ledger);
      return {
        ok: true,
        created: true,
        autoAccepted: entry.autoAccepted,
        offerAnalysis: analysis,
        entry,
      };
    }

    if (!input.entryId) {
      return { ok: false, error: "entryId is required for this action." };
    }
    const entry = ledger.inbox[input.entryId];
    if (!entry) {
      return { ok: false, error: `Inbox entry '${input.entryId}' not found.` };
    }
    const item = ledger.items[entry.sku];

    if (input.action === "reply") {
      if (!input.replyText) {
        return { ok: false, error: "replyText is required for action='reply'." };
      }
      const mode = entry.platform === "ebay" ? "ebay_api_mock" : "copy_ready_reply";
      entry.status = "replied";
      entry.resolutionNote = `[${mode}] Sent reply: ${input.replyText}`;
      entry.resolvedAt = nowIso;
      await saveLedger(ctx.host.kv, ledger);
      return {
        ok: true,
        deliveryMode: mode,
        note:
          entry.platform === "ebay"
            ? "Queued reply via eBay Sandbox mock messaging adapter."
            : `No public messaging API on ${entry.platform}. Copy and paste replyText into the ${entry.platform} app chat with @${entry.buyerHandle}.`,
        entry,
      };
    }

    if (entry.kind !== "offer" || entry.offerAmount === null) {
      return { ok: false, error: `Entry '${entry.id}' is not an offer.` };
    }

    if (input.action === "accept_offer") {
      const analysis = evaluateOffer(entry, item);
      if (item && entry.offerAmount < item.floorPrice && !input.overrideFloor) {
        return {
          ok: false,
          blockedByFloorGuard: true,
          offerAmount: entry.offerAmount,
          autoAcceptPrice: item.autoAcceptPrice,
          floorPrice: item.floorPrice,
          error: `Blocked: offer $${entry.offerAmount} is below floor price $${item.floorPrice} for ${item.sku}. Ask Alec to confirm and retry with overrideFloor=true, or send a counter_offer.`,
        };
      }
      const isAuto = analysis?.tier === "auto_accept";
      entry.status = "accepted";
      entry.autoAccepted = isAuto;
      entry.resolutionNote = isAuto
        ? `Auto-accepted offer of $${entry.offerAmount} (>= auto-accept $${item?.autoAcceptPrice}).`
        : `Approved & accepted offer of $${entry.offerAmount}${input.replyText ? ` (${input.replyText})` : ""}.`;
      entry.resolvedAt = nowIso;
      await saveLedger(ctx.host.kv, ledger);
      return {
        ok: true,
        autoAccepted: isAuto,
        entry,
        nextStep:
          entry.platform === "ebay"
            ? "Once payment clears, call record_sale_and_ship to record the order, delist other platforms, and get the eBay Label."
            : `Confirm acceptance in the ${entry.platform} app (if assisted), then call record_sale_and_ship once paid to auto-delist eBay and trigger platform prepaid shipping.`,
      };
    }

    if (input.action === "counter_offer") {
      if (!input.counterAmount) {
        return { ok: false, error: "counterAmount is required for action='counter_offer'." };
      }
      entry.status = "countered";
      entry.resolutionNote = `Countered at $${input.counterAmount}${input.replyText ? `: ${input.replyText}` : ""}`;
      entry.resolvedAt = nowIso;
      await saveLedger(ctx.host.kv, ledger);
      return {
        ok: true,
        deliveryMode: entry.platform === "ebay" ? "ebay_api_mock" : "assisted_manual",
        note:
          entry.platform === "ebay"
            ? `Counter-offer of $${input.counterAmount} sent via eBay Sandbox mock adapter.`
            : `Send counter-offer of $${input.counterAmount} to @${entry.buyerHandle} in the ${entry.platform} app.`,
        entry,
      };
    }

    // decline_offer
    entry.status = "declined";
    entry.resolutionNote = input.replyText ?? "Declined offer (below floor price).";
    entry.resolvedAt = nowIso;
    await saveLedger(ctx.host.kv, ledger);
    return { ok: true, entry };
  },
});
