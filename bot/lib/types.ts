export type PlatformId =
  | "ebay"
  | "depop"
  | "poshmark"
  | "mercari"
  | "grailed";

export type ItemCondition =
  | "new_with_tags"
  | "new_without_tags"
  | "like_new"
  | "good"
  | "fair";

export type PlatformMode = "api_live" | "api_mock" | "assisted_draft";

export type ListingStatus =
  | "draft"
  | "active"
  | "sold"
  | "delisted"
  | "pending_manual_delist";

export type PlatformListing = {
  platform: PlatformId;
  mode: PlatformMode;
  status: ListingStatus;
  externalId: string;
  url: string | null;
  listedPrice: number;
  shippingPrice: number;
  title: string;
  description: string;
  category: string;
  tags: string[];
  copyReadyText: string | null;
  publishedAt: string | null;
  delistedAt: string | null;
  notes: string;
};

export type InventoryStatus = "draft" | "listed" | "sold" | "archived";

export type InventoryItem = {
  sku: string;
  title: string;
  brand: string;
  category: string;
  size: string;
  color: string;
  condition: ItemCondition;
  weightOz: number;
  description: string;
  flaws: string;
  photoNotes: string;
  photoIds: string[];
  costOfGoods: number;
  targetPrice: number;
  autoAcceptPrice: number;
  floorPrice: number;
  status: InventoryStatus;
  createdAt: string;
  updatedAt: string;
  listings: Record<string, PlatformListing>;
};

export type InboxKind = "message" | "offer";

export type InboxStatus =
  | "open"
  | "replied"
  | "accepted"
  | "countered"
  | "declined";

export type OfferTier = "auto_accept" | "needs_approval" | "below_floor";

export type InboxEntry = {
  id: string;
  sku: string;
  platform: PlatformId;
  kind: InboxKind;
  buyerHandle: string;
  receivedAt: string;
  body: string;
  offerAmount: number | null;
  listPrice: number | null;
  status: InboxStatus;
  autoAccepted: boolean;
  resolutionNote: string | null;
  resolvedAt: string | null;
};

export type DelistOutcome = {
  platform: PlatformId;
  mode: PlatformMode;
  status: "delisted" | "pending_manual_delist" | "already_inactive";
  message: string;
  url: string | null;
};

export type SaleRecord = {
  orderId: string;
  sku: string;
  itemTitle: string;
  platform: PlatformId;
  buyerHandle: string;
  soldPrice: number;
  buyerPaidShipping: number;
  platformFee: number;
  shippingLabelCost: number;
  costOfGoods: number;
  netProfit: number;
  status: "awaiting_shipment" | "shipped";
  carrier: string | null;
  service: string | null;
  trackingNumber: string | null;
  labelUrl: string | null;
  soldAt: string;
  shippedAt: string | null;
  delistActions: DelistOutcome[];
};

export type LedgerState = {
  version: number;
  seeded: boolean;
  items: Record<string, InventoryItem>;
  inbox: Record<string, InboxEntry>;
  sales: Record<string, SaleRecord>;
  idempotency: Record<string, string>;
};

export type ComparableSale = {
  title: string;
  platform: PlatformId;
  soldPrice: number;
  shippingPrice: number;
  condition: ItemCondition;
  soldDaysAgo: number;
};

export type PlatformFeeBreakdown = {
  platform: PlatformId;
  apiCapability: "official_api" | "private_partner_api_assisted_v1" | "assisted_only";
  listPrice: number;
  buyerShipping: number;
  estimatedFee: number;
  feeFormula: string;
  netBeforeCogs: number;
  netProfit: number;
  roiPercent: number | null;
  equivalentListPriceForTargetNet: number;
  fitScore: number;
  rationale: string;
};

export type ShippingRateQuote = {
  rateId: string;
  carrier: string;
  service: string;
  cost: number;
  estimatedDays: string;
  maxWeightOz: number;
  isPlatformPrepaid: boolean;
  recommended: boolean;
  instructions: string;
};
