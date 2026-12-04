import { defineTool } from "@grok/agent-sdk/tools";
import * as z from "zod/v4";
import { generateSku, loadLedger, saveLedger } from "../lib/store.js";
import type { InventoryItem } from "../lib/types.js";

const ConditionEnum = z.enum([
  "new_with_tags",
  "new_without_tags",
  "like_new",
  "good",
  "fair",
]);

const StatusEnum = z.enum(["draft", "listed", "sold", "archived"]);

export default defineTool({
  description:
    "Create, update, inspect, or list canonical inventory items stored in durable host KV. Each item stores listing price (targetPrice), autoAcceptPrice (offers at/above auto-accept automatically), and floorPrice (offers between floor and auto-accept need Alec's approval).",
  effect: (input) =>
    input.action === "list" || input.action === "get" ? "read" : "write",
  inputSchema: z.object({
    action: z.enum(["create", "update", "get", "list"]),
    sku: z.string().optional().describe("SKU to get/update, or optional custom SKU on create"),
    statusFilter: StatusEnum.optional().describe("Filter items by status when action='list'"),
    title: z.string().optional(),
    brand: z.string().optional(),
    category: z.string().optional(),
    size: z.string().optional(),
    color: z.string().optional(),
    condition: ConditionEnum.optional(),
    weightOz: z.number().positive().optional(),
    description: z.string().optional(),
    flaws: z.string().optional(),
    photoNotes: z.string().optional(),
    photoIds: z
      .array(z.string())
      .optional()
      .describe("Private local photo IDs saved by the phone upload web app"),
    costOfGoods: z.number().min(0).optional(),
    targetPrice: z.number().positive().optional().describe("Listing price (USD)"),
    autoAcceptPrice: z
      .number()
      .positive()
      .optional()
      .describe("Offers at or above this price are accepted automatically (USD)"),
    floorPrice: z
      .number()
      .positive()
      .optional()
      .describe("Lowest offer price surfaced for Alec's approval; offers below are blocked unless overridden (USD)"),
    status: StatusEnum.optional(),
  }),
  async execute(input, ctx) {
    const now = ctx.now();
    const nowIso = now.toISOString();
    const ledger = await loadLedger(ctx.host.kv, nowIso);

    if (input.action === "list") {
      const items = Object.values(ledger.items)
        .filter((it) => !input.statusFilter || it.status === input.statusFilter)
        .map((it) => ({
          sku: it.sku,
          title: it.title,
          brand: it.brand,
          size: it.size,
          condition: it.condition,
          status: it.status,
          costOfGoods: it.costOfGoods,
          targetPrice: it.targetPrice,
          autoAcceptPrice: it.autoAcceptPrice,
          floorPrice: it.floorPrice,
          photoCount: it.photoIds?.length ?? 0,
          platforms: Object.values(it.listings).map((l) => ({
            platform: l.platform,
            status: l.status,
            listedPrice: l.listedPrice,
            mode: l.mode,
            url: l.url,
          })),
        }));
      return { count: items.length, items };
    }

    if (input.action === "get") {
      if (!input.sku) {
        return { ok: false, error: "sku is required for action='get'." };
      }
      const item = ledger.items[input.sku];
      if (!item) {
        return { ok: false, error: `SKU '${input.sku}' not found.` };
      }
      return { ok: true, item };
    }

    if (input.action === "create") {
      if (!input.title || !input.brand || !input.category || !input.description || input.targetPrice === undefined) {
        return {
          ok: false,
          error:
            "Creating an item requires title, brand, category, description, and targetPrice.",
        };
      }
      const sku = input.sku?.trim() || generateSku(input.brand, input.title, now);
      if (ledger.items[sku]) {
        return {
          ok: false,
          error: `SKU '${sku}' already exists. Use action='update' to modify it.`,
        };
      }

      const targetPrice = input.targetPrice;
      const floorPrice =
        input.floorPrice ?? Math.max(1, Math.round(targetPrice * 0.8));
      const autoAcceptPrice =
        input.autoAcceptPrice ??
        Math.max(floorPrice, Math.min(targetPrice, Math.round(targetPrice * 0.9)));

      if (floorPrice > autoAcceptPrice || autoAcceptPrice > targetPrice) {
        return {
          ok: false,
          error: `Invalid price tiers: must satisfy floorPrice ($${floorPrice}) <= autoAcceptPrice ($${autoAcceptPrice}) <= targetPrice ($${targetPrice}).`,
        };
      }

      const item: InventoryItem = {
        sku,
        title: input.title.trim(),
        brand: input.brand.trim(),
        category: input.category.trim(),
        size: input.size?.trim() || "One Size",
        color: input.color?.trim() || "Multicolor",
        condition: input.condition ?? "good",
        weightOz: input.weightOz ?? 16,
        description: input.description.trim(),
        flaws: input.flaws?.trim() || "None noted.",
        photoNotes: input.photoNotes?.trim() || "Uploaded photos inspected.",
        photoIds: input.photoIds ?? [],
        costOfGoods: input.costOfGoods ?? 0,
        targetPrice,
        autoAcceptPrice,
        floorPrice,
        status: input.status ?? "draft",
        createdAt: nowIso,
        updatedAt: nowIso,
        listings: {},
      };

      ledger.items[sku] = item;
      await saveLedger(ctx.host.kv, ledger);
      return { ok: true, created: true, item };
    }

    // update
    if (!input.sku) {
      return { ok: false, error: "sku is required for action='update'." };
    }
    const existing = ledger.items[input.sku];
    if (!existing) {
      return { ok: false, error: `SKU '${input.sku}' not found.` };
    }

    const nextTarget = input.targetPrice ?? existing.targetPrice;
    const nextAutoAccept = input.autoAcceptPrice ?? existing.autoAcceptPrice;
    const nextFloor = input.floorPrice ?? existing.floorPrice;

    if (nextFloor > nextAutoAccept || nextAutoAccept > nextTarget) {
      return {
        ok: false,
        error: `Invalid price tiers: must satisfy floorPrice ($${nextFloor}) <= autoAcceptPrice ($${nextAutoAccept}) <= targetPrice ($${nextTarget}).`,
      };
    }

    const updated: InventoryItem = {
      ...existing,
      title: input.title ?? existing.title,
      brand: input.brand ?? existing.brand,
      category: input.category ?? existing.category,
      size: input.size ?? existing.size,
      color: input.color ?? existing.color,
      condition: input.condition ?? existing.condition,
      weightOz: input.weightOz ?? existing.weightOz,
      description: input.description ?? existing.description,
      flaws: input.flaws ?? existing.flaws,
      photoNotes: input.photoNotes ?? existing.photoNotes,
      photoIds: input.photoIds ?? existing.photoIds,
      costOfGoods: input.costOfGoods ?? existing.costOfGoods,
      targetPrice: nextTarget,
      autoAcceptPrice: nextAutoAccept,
      floorPrice: nextFloor,
      status: input.status ?? existing.status,
      updatedAt: nowIso,
    };

    ledger.items[input.sku] = updated;
    await saveLedger(ctx.host.kv, ledger);
    return { ok: true, updated: true, item: updated };
  },
});
