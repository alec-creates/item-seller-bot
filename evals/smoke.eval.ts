import { defineEval, includes } from "@grok/agent-sdk/evals";

export default defineEval({
  tags: ["smoke"],
  cases: [
    {
      id: "price-and-comps",
      description: "Prices used shoes/clothes from comps with list, auto-accept, and floor prices across eBay, Depop, Poshmark, Mercari, and Grailed.",
      async test(t) {
        await t.send(
          "Price a vintage Carhartt J97 Detroit jacket size L in good condition. I paid $45 for it. Compare eBay, Depop, Poshmark, and Mercari."
        );
        t.succeeded();
        t.calledTool("price_and_comps");
        t.check(t.reply, includes(/depop/i));
        t.check(t.reply, includes(/poshmark/i));
        t.check(t.reply, includes(/mercari/i));
      },
    },
    {
      id: "crosspost-clothes-and-shoes",
      description: "Creates an item SKU with listing/auto-accept/floor prices and cross-posts to eBay Sandbox mock + Depop/Poshmark/Mercari/Grailed draft packs.",
      async test(t) {
        await t.send(
          "Create an inventory item for Dr. Martens 1460 Black Boots size 10 good condition (paid $35, list $90, auto-accept $82, floor $72) and cross-post it to eBay, Depop, Poshmark, and Mercari."
        );
        t.succeeded();
        t.calledTool("manage_inventory");
        t.calledTool("crosspost_listing");
        t.check(t.reply, includes(/poshmark/i));
        t.check(t.reply, includes(/mercari/i));
      },
    },
    {
      id: "offers-three-tier-policy",
      description: "Auto-accepts offers at or above autoAcceptPrice while surfacing offers between floor and auto-accept for Alec's approval.",
      async test(t) {
        await t.send(
          "Check my open offers, auto-accept any that meet my auto-accept price, and tell me which ones need my approval."
        );
        t.succeeded();
        t.calledTool("handle_sales_inbox");
        t.check(t.reply, includes(/auto-accept/i));
      },
    },
    {
      id: "record-sale-prepaid-label-and-delist",
      description: "Records a sale on Poshmark, auto-delists eBay, flags Mercari for manual delist, and defaults to Poshmark prepaid label.",
      async test(t) {
        await t.send(
          "SKU-DUNK-PND-105 just sold on Poshmark for $117 to buyer sneakerfan88. Record the sale, handle delisting, and show the shipping label plan."
        );
        t.succeeded();
        t.calledTool("record_sale_and_ship");
        t.check(t.reply, includes(/ebay/i));
        t.check(t.reply, includes(/mercari/i));
        t.check(t.reply, includes(/prepaid|priority/i));
      },
    },
    {
      id: "profit-dashboard",
      description: "Reports inventory valuation, net profit, and pending seller action items.",
      async test(t) {
        await t.send("Show me my current inventory, profit summary, and open action items.");
        t.succeeded();
        t.calledTool("profit_dashboard");
        t.check(t.reply, includes(/profit/i));
      },
    },
  ],
});
