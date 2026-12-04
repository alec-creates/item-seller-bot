---
name: sale-handling
description: Enforce Alec's 3-tier offer policy (auto-accept, approval band, floor guard), reply to buyers, prevent overselling, and default to each platform's prepaid shipping label.
---

# Sale, offer, and message handling

## 1. Triage offers with Alec's 3-tier pricing rule
- Call `handle_sales_inbox` (`action: "list"`).
- **Tier 1 — Auto-Accept (`offer >= autoAcceptPrice`)**: Automatically accept via `process_auto_accepts` or `accept_offer`, then notify Alec what sold/accepted.
- **Tier 2 — Needs Approval (`floorPrice <= offer < autoAcceptPrice`)**: Surface the offer with net profit after fees & COGS and ask Alec to accept or counter.
- **Tier 3 — Below Floor (`offer < floorPrice`)**: Do NOT accept unless Alec explicitly approves (`overrideFloor: true`). Propose a counter near `autoAcceptPrice` or a polite decline.

## 2. Buyer messages
- Draft concise, factual replies grounded in `manage_inventory` (`action: "get"`). Never fabricate missing measurements.

## 3. Record sale & prevent overselling (top priority)
- Immediately call `record_sale_and_ship` (`action: "record_sale"`).
- Report:
  1. **Auto-delisted (eBay API / Sandbox mock)**
  2. **Manual delist needed now (Depop / Poshmark / Mercari / Grailed)** — show exact links and confirm via `confirm_manual_delist` once Alec marks them sold/deleted.

## 4. Shipping (platform prepaid labels first)
- Default to **each platform's own prepaid label flow** (`rateId: "platform_prepaid"`):
  - **eBay**: eBay Labels (discounted USPS/UPS via Seller Hub / Logistics API).
  - **Poshmark**: Poshmark flat-rate USPS Priority prepaid label (up to 5 lbs).
  - **Mercari**: Mercari Prepaid Label (weight tier + Shipping Protection).
  - **Depop**: Depop Shipping prepaid USPS label (XS/S/M/L/XL).
  - **Grailed**: Grailed Labels on eligible US orders.
- Only use Shippo/EasyPost fallback (`fallback_usps_ground` / `fallback_ups_ground`) if Alec specifically chooses to ship on his own.
