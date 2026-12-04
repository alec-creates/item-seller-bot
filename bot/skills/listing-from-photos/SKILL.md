---
name: listing-from-photos
description: Turn used clothes and shoes photos into priced, platform-tailored listings for eBay, Depop, Poshmark, Mercari, and Grailed.
---

# Listing from photos (used clothes & shoes)

1. **Inspect photos carefully.** Identify brand, model/style code, garment/shoe category, size, color, material, visible wear/flaws (creasing, outsole wear, stains, fading, pilling), and box/tags. Keep photos private.
2. **Fill only critical gaps.** If cost of goods (COGS), measurements (pit-to-pit, length, inseam), or packed weight (oz) are missing, ask in 2–3 short bullets — or proceed with clearly labeled estimates if Alec wants speed.
3. **Run comps and 3-tier pricing.** Call `price_and_comps` with item keywords, brand, category, condition, and COGS.
   - Propose three numbers per item: **Listing Price** (`targetPrice`), **Auto-Accept Price** (`autoAcceptPrice`), and **Floor Price** (`floorPrice`).
   - Show a compact comparison across **eBay, Depop, Poshmark, Mercari, and Grailed** (include Grailed for sneakers, streetwear, workwear, or designer items; skip Etsy).
4. **Save & cross-post.**
   - Save the canonical SKU via `manage_inventory` (`action: "create"`).
   - Call `crosspost_listing` to publish to eBay (starting in eBay Sandbox — eBay's free test environment with fake listings and fake money) and output copy-ready draft packs for Depop, Poshmark, Mercari, and (when relevant) Grailed.
   - Remind Alec to paste the live URLs (`mark_manual_live`) so delist alerts stay active.
