# item-seller-bot

A resale assistant for used clothes and shoes. Snap photos on your phone, get a priced listing for several marketplaces (eBay, Depop, Poshmark, Mercari, Grailed), and let the bot track offers, sales, shipping and profit.

- eBay listings are created through eBay's API. The other marketplaces get a copy-ready draft you paste in.
- Photos stay on your own computer (in `web/.private-uploads/`) and are never uploaded to a public image host.
- eBay starts in **sandbox**, which is eBay's free test mode with fake listings and fake money. Nothing touches your real eBay account until you switch it to production.

## Prerequisites

- Node 22 or newer
- A phone and a computer on the same Wi-Fi network

## Setup

```bash
npm install
npm --prefix web install
npm run web:build
npm run phone
```

The last command starts the bot and the phone app together. Leave it running.

## Open it on your phone

1. Keep `npm run phone` running on your computer.
2. Look in the terminal for the line starting with `Open on your phone`. It shows an address like `http://192.168.1.20:8787`.
3. Type that address into your phone's browser (the phone must be on the same Wi-Fi).
4. Optional: use "Add to Home Screen" so it opens like an app.

On the computer itself you can use `http://127.0.0.1:8787`.

## Credentials

Put any keys or tokens in a local `.env` file in the project root. Never paste them into the chat, and never commit them. `.env` is already ignored by git.

Settings the app reads (all optional to start):

- `EBAY_ENV` - leave unset for sandbox; set to `production` only when you are ready for real listings.
- `EBAY_USER_ACCESS_TOKEN`, `EBAY_PAYMENT_POLICY_ID`, `EBAY_FULFILLMENT_POLICY_ID`, `EBAY_RETURN_POLICY_ID`, `EBAY_MERCHANT_LOCATION_KEY` - eBay account details.
- `WEB_ACCESS_TOKEN` - optional password for the phone app.

## Checking the code

```bash
npm run check:all
```
