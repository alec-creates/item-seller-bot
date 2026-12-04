import {
  defineChannel,
  localDevStrict,
  POST,
  sharedSecretAuth,
} from "@grok/agent-sdk/channels";
import * as z from "zod/v4";
import { ALL_PLATFORMS } from "../lib/fees.js";

const PlatformEnum = z.enum(ALL_PLATFORMS);

type MarketplaceChannelState = {
  lastEventType: string;
  sku: string;
  platform: string;
};

const WebhookPayloadSchema = z.discriminatedUnion("eventType", [
  z.object({
    eventType: z.literal("sale"),
    orderId: z.string().optional(),
    sku: z.string(),
    platform: PlatformEnum,
    buyerHandle: z.string().default("buyer"),
    soldPrice: z.number().positive(),
    buyerPaidShipping: z.number().min(0).default(10),
  }),
  z.object({
    eventType: z.literal("offer"),
    sku: z.string(),
    platform: PlatformEnum,
    buyerHandle: z.string(),
    offerAmount: z.number().positive(),
    body: z.string().optional(),
  }),
  z.object({
    eventType: z.literal("message"),
    sku: z.string(),
    platform: PlatformEnum,
    buyerHandle: z.string(),
    body: z.string(),
  }),
]);

export default defineChannel<MarketplaceChannelState>({
  state: { lastEventType: "", sku: "", platform: "" },
  auth: [
    sharedSecretAuth({
      header: "x-marketplace-secret",
      secret: "MARKETPLACE_WEBHOOK_TOKEN",
    }),
    localDevStrict(),
  ],
  routes: [
    POST("/events", {
      description:
        "Receive marketplace sale, offer, or buyer message webhooks and start a handling turn (auto-accepting offers at or above autoAcceptPrice).",
      bodySchema: WebhookPayloadSchema,
      handler: async (_req, { callTool, send, waitUntil, body }) => {
        if (body.eventType === "sale") {
          const recorded = await callTool("record_sale_and_ship", {
            action: "record_sale",
            sku: body.sku,
            orderId: body.orderId,
            platform: body.platform,
            buyerHandle: body.buyerHandle,
            soldPrice: body.soldPrice,
            buyerPaidShipping: body.buyerPaidShipping,
          });

          waitUntil(
            send(
              `A sale webhook arrived for ${body.sku} on ${body.platform} ($${body.soldPrice}). Summarize the recorded sale, highlight any manual delist actions required immediately, and show the platform prepaid label instructions.`,
              {
                continuationToken: `item:${body.sku}`,
                state: {
                  lastEventType: "sale",
                  sku: body.sku,
                  platform: body.platform,
                },
                title: `Sale: ${body.sku} (${body.platform})`,
                workspaceFiles: {
                  "webhook-result.json": JSON.stringify(recorded.result ?? null, null, 2),
                },
              }
            )
          );
          return new Response(null, { status: 202 });
        }

        const ingested = await callTool("handle_sales_inbox", {
          action: "ingest",
          sku: body.sku,
          platform: body.platform,
          kind: body.eventType,
          buyerHandle: body.buyerHandle,
          body:
            body.eventType === "offer"
              ? body.body ?? `Buyer sent an offer of $${body.offerAmount}.`
              : body.body,
          offerAmount: body.eventType === "offer" ? body.offerAmount : undefined,
        });

        const autoAccepted =
          typeof ingested.result === "object" &&
          ingested.result !== null &&
          "autoAccepted" in ingested.result &&
          Boolean((ingested.result as { autoAccepted?: boolean }).autoAccepted);

        const promptText =
          body.eventType === "offer" && autoAccepted
            ? `Offer of $${body.offerAmount} on ${body.platform} from @${body.buyerHandle} for ${body.sku} met Alec's auto-accept price and was ACCEPTED automatically. Summarize webhook-result.json and note next steps once payment clears.`
            : `New ${body.eventType} on ${body.platform} from @${body.buyerHandle} for ${body.sku}. Review webhook-result.json against Alec's auto-accept/floor prices and surface the recommended action for his approval.`;

        waitUntil(
          send(promptText, {
            continuationToken: `item:${body.sku}`,
            state: {
              lastEventType: body.eventType,
              sku: body.sku,
              platform: body.platform,
            },
            title: `${body.eventType}: ${body.sku} (${body.platform})`,
            workspaceFiles: {
              "webhook-result.json": JSON.stringify(ingested.result ?? null, null, 2),
            },
          })
        );
        return new Response(null, { status: 202 });
      },
    }),
  ],
});
