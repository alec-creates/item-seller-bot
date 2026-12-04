import React, { useEffect, useRef, useState } from "react";

type TabId = "list" | "inbox" | "profit";
type PlatformId = "ebay" | "depop" | "poshmark" | "mercari" | "grailed";
type Condition = "new_with_tags" | "new_without_tags" | "like_new" | "good" | "fair";

type UploadedPhoto = {
  id: string;
  name: string;
  previewUrl: string;
};

type PlatformComparisonRow = {
  platform: PlatformId;
  apiCapability: string;
  listPrice: number;
  estimatedFee: number;
  netBeforeCogs: number;
  netProfit: number;
  equivalentListPriceForTargetNet: number;
  fitScore: number;
  rationale: string;
};

type CompsResponse = {
  source: string;
  sourceNote: string;
  matchedCategory: string;
  pricing: {
    lowSoldPrice: number;
    medianSoldPrice: number;
    highSoldPrice: number;
    avgShipping: number;
    recommendedListPrice: number;
    suggestedAutoAcceptPrice: number;
    suggestedFloorPrice: number;
  };
  comparableSales: Array<{
    title: string;
    platform: PlatformId;
    soldPrice: number;
    soldDaysAgo: number;
  }>;
  platformComparison: PlatformComparisonRow[];
};

type CrosspostResultItem = {
  platform: PlatformId;
  deduped: boolean;
  estimatedFee: number;
  estimatedNetBeforeCogs: number;
  listing: {
    platform: PlatformId;
    mode: string;
    status: string;
    externalId: string;
    url: string | null;
    listedPrice: number;
    copyReadyText: string | null;
    notes: string;
  };
};

type InboxItem = {
  id: string;
  sku: string;
  itemTitle: string;
  platform: PlatformId;
  kind: "message" | "offer";
  buyerHandle: string;
  body: string;
  offerAmount: number | null;
  listPrice: number | null;
  targetPrice: number | null;
  autoAcceptPrice: number | null;
  floorPrice: number | null;
  status: string;
  autoAccepted: boolean;
  resolutionNote: string | null;
  offerAnalysis: {
    tier: "auto_accept" | "needs_approval" | "below_floor";
    estimatedNetProfit: number;
    suggestedAction: string;
  } | null;
};

type DashboardData = {
  summary: {
    activeItemCount: number;
    activeInventoryCogs: number;
    activeInventoryEstValue: number;
    soldCount: number;
    grossSales: number;
    totalPlatformFees: number;
    totalShippingLabels: number;
    totalSoldCogs: number;
    totalNetProfit: number;
    overallRoiPercent: number | null;
  };
  byPlatform: Record<
    string,
    {
      soldCount: number;
      grossSales: number;
      fees: number;
      netProfit: number;
      activeListings: number;
    }
  >;
  actionQueue: {
    pendingManualDelists: Array<{
      sku: string;
      itemTitle: string;
      platform: PlatformId;
      url: string | null;
      externalId: string;
    }>;
    unshippedOrders: Array<{
      orderId: string;
      sku: string;
      itemTitle: string;
      platform: PlatformId;
      soldPrice: number;
    }>;
    openOffersCount: number;
    openMessagesCount: number;
  };
  activeInventory?: Array<{
    sku: string;
    title: string;
    status: string;
    costOfGoods: number;
    targetPrice: number;
    autoAcceptPrice: number;
    floorPrice: number;
    activePlatforms: string[];
  }>;
  recentSales?: Array<{
    orderId: string;
    sku: string;
    itemTitle: string;
    platform: PlatformId;
    soldPrice: number;
    platformFee: number;
    shippingLabelCost: number;
    costOfGoods: number;
    netProfit: number;
    status: string;
  }>;
};

const PLATFORM_LABELS: Record<PlatformId, string> = {
  ebay: "eBay (Sandbox API)",
  depop: "Depop (Copy Pack)",
  poshmark: "Poshmark (Copy Pack)",
  mercari: "Mercari (Copy Pack)",
  grailed: "Grailed (Copy Pack)",
};

async function invokeTool<T>(toolName: string, input: Record<string, unknown>): Promise<T> {
  const res = await fetch(`/api/tools/${encodeURIComponent(toolName)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ input }),
  });
  const data = (await res.json()) as { ok?: boolean; result?: T; error?: string };
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `Tool ${toolName} failed`);
  }
  return (data.result ?? data) as T;
}

export default function App() {
  const [tab, setTab] = useState<TabId>("list");
  const [toast, setToast] = useState<string | null>(null);
  const [health, setHealth] = useState<{
    agentConnected: boolean;
    ebayEnv: string;
    photosPrivate: boolean;
  } | null>(null);

  // Listing flow state
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const libraryInputRef = useRef<HTMLInputElement | null>(null);
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState("");
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [condition, setCondition] = useState<Condition>("good");
  const [weightOz, setWeightOz] = useState("24");
  const [cogs, setCogs] = useState("20");
  const [flaws, setFlaws] = useState("");

  const [comps, setComps] = useState<CompsResponse | null>(null);
  const [loadingComps, setLoadingComps] = useState(false);

  // Draft review state
  const [draftTitle, setDraftTitle] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftTargetPrice, setDraftTargetPrice] = useState("");
  const [draftAutoAccept, setDraftAutoAccept] = useState("");
  const [draftFloorPrice, setDraftFloorPrice] = useState("");
  const [selectedPlatforms, setSelectedPlatforms] = useState<PlatformId[]>([
    "ebay",
    "depop",
    "poshmark",
    "mercari",
  ]);
  const [publishing, setPublishing] = useState(false);
  const [publishedSku, setPublishedSku] = useState<string | null>(null);
  const [crosspostResults, setCrosspostResults] = useState<CrosspostResultItem[]>([]);
  const [manualUrls, setManualUrls] = useState<Record<string, string>>({});

  // Inbox & Dashboard state
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [counterDrafts, setCounterDrafts] = useState<Record<string, string>>({});
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }

  async function refreshHealth() {
    try {
      const res = await fetch("/api/health");
      const json = (await res.json()) as {
        agentConnected: boolean;
        ebayEnv: string;
        photosPrivate: boolean;
      };
      setHealth(json);
    } catch {
      setHealth({ agentConnected: false, ebayEnv: "sandbox", photosPrivate: true });
    }
  }

  async function refreshInbox() {
    try {
      const data = await invokeTool<{ entries: InboxItem[] }>("handle_sales_inbox", {
        action: "list",
        statusFilter: "open",
      });
      setInbox(data.entries ?? []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load inbox");
    }
  }

  async function refreshDashboard() {
    try {
      const data = await invokeTool<DashboardData>("profit_dashboard", {
        includeItemRows: true,
      });
      setDashboard(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not load dashboard");
    }
  }

  useEffect(() => {
    refreshHealth();
    refreshInbox();
    refreshDashboard();
  }, []);

  async function handlePhotoFiles(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    setUploadingPhotos(true);
    try {
      const form = new FormData();
      Array.from(fileList).forEach((f) => form.append("photos", f));
      const res = await fetch("/api/photos", { method: "POST", body: form });
      const data = (await res.json()) as {
        ok: boolean;
        photos?: UploadedPhoto[];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.photos) {
        throw new Error(data.error || "Photo upload failed");
      }
      setPhotos((prev) => [...prev, ...data.photos!].slice(0, 8));
      showToast(`Saved ${data.photos.length} photo(s) privately on your server.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingPhotos(false);
    }
  }

  async function handlePriceAndDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) {
      showToast("Enter what the item is (e.g. Nike Dunk Low Panda 10.5)");
      return;
    }
    setLoadingComps(true);
    setPublishedSku(null);
    setCrosspostResults([]);
    try {
      const result = await invokeTool<CompsResponse>("price_and_comps", {
        query: query.trim(),
        brand: brand.trim() || undefined,
        condition,
        costOfGoods: Number(cogs) || 0,
      });
      setComps(result);

      const cleanTitle = `${brand.trim() ? `${brand.trim()} ` : ""}${query.trim()}${
        size.trim() ? ` Size ${size.trim()}` : ""
      }${color.trim() ? ` ${color.trim()}` : ""}`.slice(0, 80);

      setDraftTitle(cleanTitle);
      setDraftDescription(
        `${cleanTitle}. Condition: ${condition.replace(/_/g, " ")}.${
          flaws.trim() ? ` Flaws: ${flaws.trim()}.` : " Clean pre-owned shape with no major flaws."
        } Stored in a smoke-free home and ships fast with platform prepaid tracking.`
      );
      setDraftTargetPrice(String(result.pricing.recommendedListPrice));
      setDraftAutoAccept(String(result.pricing.suggestedAutoAcceptPrice));
      setDraftFloorPrice(String(result.pricing.suggestedFloorPrice));

      // Auto-select Grailed if sneakers or streetwear/workwear
      const cat = `${result.matchedCategory} ${query} ${brand}`.toLowerCase();
      const includeGrailed = /sneaker|shoe|dunk|jordan|carhartt|streetwear|workwear|arc'teryx|vintage/.test(cat);
      setSelectedPlatforms(
        includeGrailed
          ? ["ebay", "depop", "poshmark", "mercari", "grailed"]
          : ["ebay", "depop", "poshmark", "mercari"]
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Pricing lookup failed");
    } finally {
      setLoadingComps(false);
    }
  }

  function togglePlatform(p: PlatformId) {
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
    );
  }

  async function handleApproveAndPublish() {
    if (selectedPlatforms.length === 0) {
      showToast("Pick at least one platform.");
      return;
    }
    const target = Number(draftTargetPrice);
    const autoAccept = Number(draftAutoAccept);
    const floor = Number(draftFloorPrice);
    if (!target || !autoAccept || !floor || floor > autoAccept || autoAccept > target) {
      showToast("Check prices: Floor <= Auto-Accept <= Listing Price.");
      return;
    }

    setPublishing(true);
    try {
      const created = await invokeTool<{ ok: boolean; item?: { sku: string }; error?: string }>(
        "manage_inventory",
        {
          action: "create",
          title: draftTitle.trim(),
          brand: brand.trim() || "Unbranded",
          category: comps?.matchedCategory || "Used Clothes & Shoes",
          size: size.trim() || "One Size",
          color: color.trim() || "Multicolor",
          condition,
          weightOz: Number(weightOz) || 20,
          description: draftDescription.trim(),
          flaws: flaws.trim() || "None noted.",
          photoNotes: `${photos.length} private photo(s) attached from phone.`,
          photoIds: photos.map((p) => p.id),
          costOfGoods: Number(cogs) || 0,
          targetPrice: target,
          autoAcceptPrice: autoAccept,
          floorPrice: floor,
        }
      );

      if (!created.ok || !created.item) {
        throw new Error(created.error || "Could not create SKU");
      }

      const sku = created.item.sku;
      const cross = await invokeTool<{
        ok: boolean;
        results?: CrosspostResultItem[];
        error?: string;
      }>("crosspost_listing", {
        action: "crosspost",
        sku,
        platforms: selectedPlatforms,
        shippingPrice: comps?.pricing.avgShipping ?? 10,
        feeAdjustPricing: true,
      });

      if (!cross.ok || !cross.results) {
        throw new Error(cross.error || "Cross-post failed");
      }

      setPublishedSku(sku);
      setCrosspostResults(cross.results);
      showToast(`Saved ${sku} & built ${cross.results.length} platform listings!`);
      refreshDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Publish failed");
    } finally {
      setPublishing(false);
    }
  }

  async function copyDraft(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`Copied ${label} draft — paste into the ${label} app!`);
    } catch {
      showToast("Select and copy the text box below.");
    }
  }

  async function markManualLive(platform: PlatformId) {
    if (!publishedSku) return;
    const url = manualUrls[platform]?.trim();
    try {
      await invokeTool("crosspost_listing", {
        action: "mark_manual_live",
        sku: publishedSku,
        platform,
        liveUrl: url || undefined,
      });
      showToast(`Marked ${platform} live — delist tracking active!`);
      refreshDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save URL");
    }
  }

  async function runAutoAccepts() {
    setBusyId("auto-accept");
    try {
      const res = await invokeTool<{
        autoAcceptedCount: number;
        needsApprovalCount: number;
      }>("handle_sales_inbox", { action: "process_auto_accepts" });
      showToast(
        `Auto-accepted ${res.autoAcceptedCount} offer(s); ${res.needsApprovalCount} awaiting your approval.`
      );
      await refreshInbox();
      await refreshDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Auto-accept failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleInboxAction(
    entryId: string,
    action: "accept_offer" | "counter_offer" | "decline_offer" | "reply"
  ) {
    setBusyId(entryId);
    try {
      const payload: Record<string, unknown> = { action, entryId };
      if (action === "reply") {
        const txt = replyDrafts[entryId]?.trim();
        if (!txt) {
          showToast("Type a reply first.");
          return;
        }
        payload.replyText = txt;
      }
      if (action === "counter_offer") {
        const amt = Number(counterDrafts[entryId]);
        if (!amt) {
          showToast("Enter a counter amount first.");
          return;
        }
        payload.counterAmount = amt;
      }
      const res = await invokeTool<{ ok: boolean; error?: string }>(
        "handle_sales_inbox",
        payload
      );
      if (res.ok === false) {
        showToast(res.error || "Action blocked");
      } else {
        showToast(`Updated ${entryId} (${action.replace(/_/g, " ")}).`);
      }
      await refreshInbox();
      await refreshDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDelist(sku: string, platform: PlatformId) {
    setBusyId(`${sku}:${platform}`);
    try {
      await invokeTool("record_sale_and_ship", {
        action: "confirm_manual_delist",
        sku,
        platform,
      });
      showToast(`Confirmed ${platform} delisted for ${sku}.`);
      await refreshDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to confirm delist");
    } finally {
      setBusyId(null);
    }
  }

  async function generatePrepaidLabel(orderId: string) {
    setBusyId(orderId);
    try {
      const res = await invokeTool<{
        label?: { carrier: string; trackingNumber: string };
      }>("record_sale_and_ship", {
        action: "buy_label",
        orderId,
        rateId: "platform_prepaid",
      });
      showToast(
        `Prepaid label ready (${res.label?.carrier ?? "Platform"}: ${res.label?.trackingNumber ?? "ok"})`
      );
      await refreshDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Label failed");
    } finally {
      setBusyId(null);
    }
  }

  async function quickRecordSale(sku: string, defaultPrice: number) {
    const platInput = window.prompt(
      "Which platform did it sell on? (ebay, depop, poshmark, mercari, grailed)",
      "poshmark"
    );
    if (!platInput) return;
    const platform = platInput.trim().toLowerCase() as PlatformId;
    const priceInput = window.prompt("Sold price ($)?", String(defaultPrice));
    const soldPrice = Number(priceInput);
    if (!soldPrice) return;

    setBusyId(sku);
    try {
      const res = await invokeTool<{
        ok: boolean;
        error?: string;
        delistSummary?: { autoDelistedCount: number; pendingManualDelistCount: number };
      }>("record_sale_and_ship", {
        action: "record_sale",
        sku,
        platform,
        soldPrice,
      });
      if (!res.ok) {
        showToast(res.error || "Could not record sale");
      } else {
        showToast(
          `Sold! Auto-delisted ${res.delistSummary?.autoDelistedCount ?? 0}; ${res.delistSummary?.pendingManualDelistCount ?? 0} manual delist(s) flagged.`
        );
      }
      await refreshDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not record sale");
    } finally {
      setBusyId(null);
    }
  }

  const urgentCount =
    (dashboard?.actionQueue.pendingManualDelists.length ?? 0) +
    (dashboard?.actionQueue.unshippedOrders.length ?? 0);

  return (
    <div className="app-shell">
      {toast && <div className="toast">{toast}</div>}

      <header className="topbar">
        <div>
          <h1>Item Seller</h1>
          <div className="pill-row" style={{ marginTop: 4 }}>
            <span className={`pill ${health?.agentConnected ? "ok" : "danger"}`}>
              {health?.agentConnected ? "Agent Live" : "Agent Offline"}
            </span>
            <span className="pill info">Photos Private</span>
            <span className="pill warn">
              eBay: {health?.ebayEnv === "production" ? "Prod" : "Sandbox (Test)"}
            </span>
          </div>
        </div>
      </header>

      {tab === "list" && (
        <>
          <section className="card">
            <h2>1. Snap or Pick Item Photos</h2>
            <p className="tiny">
              Photos stay strictly private on your local machine — never uploaded publicly.
            </p>

            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              multiple
              hidden
              onChange={(e) => handlePhotoFiles(e.target.files)}
            />
            <input
              ref={libraryInputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => handlePhotoFiles(e.target.files)}
            />

            <div className="photo-actions">
              <button
                type="button"
                className="btn primary"
                disabled={uploadingPhotos}
                onClick={() => cameraInputRef.current?.click()}
              >
                {uploadingPhotos ? "Saving..." : "Take Photo"}
              </button>
              <button
                type="button"
                className="btn"
                disabled={uploadingPhotos}
                onClick={() => libraryInputRef.current?.click()}
              >
                Pick Photos
              </button>
            </div>

            {photos.length > 0 && (
              <div className="photo-strip">
                {photos.map((p) => (
                  <div key={p.id} className="photo-thumb">
                    <img src={p.previewUrl} alt={p.name} />
                    <button
                      type="button"
                      className="photo-remove"
                      aria-label="Remove photo"
                      onClick={() =>
                        setPhotos((prev) => prev.filter((item) => item.id !== p.id))
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <form className="card" onSubmit={handlePriceAndDraft}>
            <h2>2. Item Details & Comps</h2>
            <div className="field">
              <label>What is it? (clothes or shoes)</label>
              <input
                placeholder="e.g. Nike Dunk Low Panda 10.5 or Carhartt J97 Jacket"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                required
              />
            </div>

            <div className="grid-2">
              <div className="field">
                <label>Brand</label>
                <input
                  placeholder="Nike, Carhartt, Levi's..."
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Size</label>
                <input
                  placeholder="L, 10.5, 32x32"
                  value={size}
                  onChange={(e) => setSize(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-3">
              <div className="field">
                <label>Condition</label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as Condition)}
                >
                  <option value="new_with_tags">New w/ Tags</option>
                  <option value="new_without_tags">New No Tags</option>
                  <option value="like_new">Like New</option>
                  <option value="good">Good</option>
                  <option value="fair">Fair</option>
                </select>
              </div>
              <div className="field">
                <label>Cost ($)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={cogs}
                  onChange={(e) => setCogs(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Weight (oz)</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={weightOz}
                  onChange={(e) => setWeightOz(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label>Color</label>
                <input
                  placeholder="Black / White"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Flaws (optional)</label>
                <input
                  placeholder="Light creasing, cuff fade..."
                  value={flaws}
                  onChange={(e) => setFlaws(e.target.value)}
                />
              </div>
            </div>

            <button type="submit" className="btn primary" disabled={loadingComps}>
              {loadingComps ? "Checking sold comps..." : "Price & Build Draft"}
            </button>
          </form>

          {comps && (
            <section className="card">
              <h2>3. Review Draft & Approve</h2>
              <p className="tiny" style={{ marginTop: 0 }}>
                Comps ({comps.matchedCategory}): ${comps.pricing.lowSoldPrice}–$
                {comps.pricing.highSoldPrice} (median ${comps.pricing.medianSoldPrice}).{" "}
                {comps.sourceNote}
              </p>

              <div className="field">
                <label>Listing Title</label>
                <input
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                />
              </div>

              <div className="field">
                <label>Description</label>
                <textarea
                  value={draftDescription}
                  onChange={(e) => setDraftDescription(e.target.value)}
                />
              </div>

              <div className="grid-3">
                <div className="field">
                  <label>Listing ($)</label>
                  <input
                    type="number"
                    value={draftTargetPrice}
                    onChange={(e) => setDraftTargetPrice(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Auto-Accept ($)</label>
                  <input
                    type="number"
                    value={draftAutoAccept}
                    onChange={(e) => setDraftAutoAccept(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Floor ($)</label>
                  <input
                    type="number"
                    value={draftFloorPrice}
                    onChange={(e) => setDraftFloorPrice(e.target.value)}
                  />
                </div>
              </div>
              <p className="tiny" style={{ marginTop: -4, marginBottom: 12 }}>
                Offers &gt;= <strong>${draftAutoAccept || "?"}</strong> auto-accept.
                Offers between <strong>${draftFloorPrice || "?"}</strong> and{" "}
                <strong>${draftAutoAccept || "?"}</strong> ask your approval.
              </p>

              <h3>Platforms (ranked by net profit + demand)</h3>
              {comps.platformComparison.map((row) => {
                const checked = selectedPlatforms.includes(row.platform);
                return (
                  <label
                    key={row.platform}
                    className={`platform-check ${checked ? "selected" : ""}`}
                  >
                    <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => togglePlatform(row.platform)}
                        style={{ width: 18, height: 18, marginTop: 2 }}
                      />
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>
                          {PLATFORM_LABELS[row.platform]}
                        </div>
                        <div className="tiny">{row.rationale}</div>
                      </div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div style={{ fontWeight: 700, color: "#86efac" }}>
                        +${row.netProfit.toFixed(0)} net
                      </div>
                      <div className="tiny">
                        List ${row.equivalentListPriceForTargetNet}
                      </div>
                    </div>
                  </label>
                );
              })}

              <button
                type="button"
                className="btn success"
                style={{ marginTop: 6 }}
                disabled={publishing}
                onClick={handleApproveAndPublish}
              >
                {publishing ? "Publishing..." : "Approve & Cross-Post"}
              </button>
            </section>
          )}

          {crosspostResults.length > 0 && (
            <section className="card">
              <h2>4. Live & Copy-Ready Packs ({publishedSku})</h2>
              <p className="tiny">
                eBay starts in Sandbox (eBay's free test environment with fake listings and
                fake money). Tap Copy to paste into Depop, Poshmark, Mercari, or Grailed.
              </p>
              {crosspostResults.map((res) => (
                <div
                  key={res.platform}
                  style={{
                    borderTop: "1px solid var(--border)",
                    paddingTop: 10,
                    marginTop: 10,
                  }}
                >
                  <div className="row-between">
                    <strong>
                      {res.platform.toUpperCase()} — ${res.listing.listedPrice}
                    </strong>
                    <span
                      className={`pill ${
                        res.listing.status === "active" ? "ok" : "info"
                      }`}
                    >
                      {res.listing.status}
                    </span>
                  </div>
                  <p className="tiny" style={{ margin: "4px 0" }}>
                    Est. fee ${res.estimatedFee.toFixed(2)} · Net before COGS $
                    {res.estimatedNetBeforeCogs.toFixed(2)}
                  </p>
                  <p className="tiny" style={{ margin: "4px 0" }}>
                    {res.listing.notes}
                  </p>

                  {res.listing.copyReadyText && (
                    <>
                      <div className="copy-box">{res.listing.copyReadyText}</div>
                      <div className="inline-actions">
                        <button
                          type="button"
                          className="btn primary small"
                          onClick={() =>
                            copyDraft(res.listing.copyReadyText!, res.platform)
                          }
                        >
                          Copy {res.platform} Draft
                        </button>
                      </div>
                      <div className="inline-actions" style={{ marginTop: 8 }}>
                        <input
                          placeholder={`Paste live ${res.platform} URL (optional)`}
                          value={manualUrls[res.platform] ?? ""}
                          onChange={(e) =>
                            setManualUrls((prev) => ({
                              ...prev,
                              [res.platform]: e.target.value,
                            }))
                          }
                          style={{
                            flex: 1,
                            minWidth: 160,
                            background: "var(--bg)",
                            color: "var(--text)",
                            border: "1px solid var(--border)",
                            borderRadius: 8,
                            padding: "8px 10px",
                            fontSize: "0.82rem",
                          }}
                        />
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => markManualLive(res.platform)}
                        >
                          Mark Posted
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </section>
          )}
        </>
      )}

      {tab === "inbox" && (
        <section className="card">
          <div className="row-between" style={{ marginBottom: 10 }}>
            <h2 style={{ margin: 0 }}>Offers & Buyer Messages</h2>
            <button
              type="button"
              className="btn primary small"
              disabled={busyId === "auto-accept"}
              onClick={runAutoAccepts}
            >
              Run Auto-Accept
            </button>
          </div>
          <p className="tiny" style={{ marginTop: 0 }}>
            Offers &gt;= Auto-Accept accept automatically. Offers between Floor and
            Auto-Accept wait for your tap.
          </p>

          {inbox.length === 0 && (
            <p className="muted">Inbox clear — no open offers or buyer messages.</p>
          )}

          {inbox.map((entry) => {
            const tier = entry.offerAnalysis?.tier;
            return (
              <div
                key={entry.id}
                style={{
                  borderTop: "1px solid var(--border)",
                  paddingTop: 12,
                  marginTop: 12,
                }}
              >
                <div className="row-between">
                  <strong>
                    {entry.platform.toUpperCase()} · @{entry.buyerHandle}
                  </strong>
                  {entry.kind === "message" ? (
                    <span className="pill info">Message</span>
                  ) : tier === "auto_accept" ? (
                    <span className="pill ok">Auto-Accept Ready</span>
                  ) : tier === "needs_approval" ? (
                    <span className="pill warn">Needs Approval</span>
                  ) : (
                    <span className="pill danger">Below Floor</span>
                  )}
                </div>

                <div className="tiny" style={{ marginTop: 3 }}>
                  {entry.itemTitle} ({entry.sku})
                </div>
                <p style={{ margin: "6px 0", fontSize: "0.9rem" }}>{entry.body}</p>

                {entry.offerAnalysis && (
                  <div className="tiny">
                    Offer <strong>${entry.offerAmount}</strong> · List ${entry.targetPrice} ·
                    Auto-Accept ${entry.autoAcceptPrice} · Floor ${entry.floorPrice} · Est.
                    profit <strong>${entry.offerAnalysis.estimatedNetProfit}</strong>
                  </div>
                )}

                {entry.kind === "offer" ? (
                  <div className="inline-actions">
                    {tier !== "below_floor" && (
                      <button
                        type="button"
                        className="btn success small"
                        disabled={busyId === entry.id}
                        onClick={() => handleInboxAction(entry.id, "accept_offer")}
                      >
                        Accept ${entry.offerAmount}
                      </button>
                    )}
                    <input
                      type="number"
                      placeholder={`Counter ($${entry.autoAcceptPrice ?? ""})`}
                      value={counterDrafts[entry.id] ?? ""}
                      onChange={(e) =>
                        setCounterDrafts((p) => ({ ...p, [entry.id]: e.target.value }))
                      }
                      style={{
                        width: 112,
                        background: "var(--bg)",
                        color: "var(--text)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        padding: "6px 8px",
                        fontSize: "0.84rem",
                      }}
                    />
                    <button
                      type="button"
                      className="btn small"
                      disabled={busyId === entry.id}
                      onClick={() => handleInboxAction(entry.id, "counter_offer")}
                    >
                      Counter
                    </button>
                    <button
                      type="button"
                      className="btn danger small"
                      disabled={busyId === entry.id}
                      onClick={() => handleInboxAction(entry.id, "decline_offer")}
                    >
                      Decline
                    </button>
                  </div>
                ) : (
                  <div className="inline-actions">
                    <input
                      placeholder="Write a quick reply..."
                      value={replyDrafts[entry.id] ?? ""}
                      onChange={(e) =>
                        setReplyDrafts((p) => ({ ...p, [entry.id]: e.target.value }))
                      }
                      style={{
                        flex: 1,
                        minWidth: 180,
                        background: "var(--bg)",
                        color: "var(--text)",
                        border: "1px solid var(--border)",
                        borderRadius: 8,
                        padding: "8px 10px",
                        fontSize: "0.85rem",
                      }}
                    />
                    <button
                      type="button"
                      className="btn primary small"
                      disabled={busyId === entry.id}
                      onClick={() => handleInboxAction(entry.id, "reply")}
                    >
                      Send Reply
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {tab === "profit" && dashboard && (
        <>
          <section className="card">
            <div className="row-between" style={{ marginBottom: 8 }}>
              <h2 style={{ margin: 0 }}>Inventory & Profit</h2>
              <button
                type="button"
                className="btn small"
                onClick={refreshDashboard}
              >
                Refresh
              </button>
            </div>
            <div className="stat-grid">
              <div className="stat-tile">
                <div className="val" style={{ color: "#86efac" }}>
                  ${dashboard.summary.totalNetProfit.toFixed(2)}
                </div>
                <div className="lbl">
                  Realized Net Profit ({dashboard.summary.overallRoiPercent ?? 0}% ROI)
                </div>
              </div>
              <div className="stat-tile">
                <div className="val">${dashboard.summary.activeInventoryEstValue}</div>
                <div className="lbl">
                  Active Inventory ({dashboard.summary.activeItemCount} items · $
                  {dashboard.summary.activeInventoryCogs} COGS)
                </div>
              </div>
            </div>
          </section>

          {dashboard.actionQueue.pendingManualDelists.length > 0 && (
            <section className="card" style={{ borderColor: "var(--red)" }}>
              <h2>Delist Now (Prevent Overselling)</h2>
              {dashboard.actionQueue.pendingManualDelists.map((d) => (
                <div
                  key={`${d.sku}:${d.platform}`}
                  className="row-between"
                  style={{ padding: "8px 0", borderTop: "1px solid var(--border)" }}
                >
                  <div>
                    <strong>
                      {d.platform.toUpperCase()} — {d.itemTitle}
                    </strong>
                    <div className="tiny">{d.url ?? d.externalId}</div>
                  </div>
                  <button
                    type="button"
                    className="btn danger small"
                    disabled={busyId === `${d.sku}:${d.platform}`}
                    onClick={() => confirmDelist(d.sku, d.platform)}
                  >
                    Mark Delisted
                  </button>
                </div>
              ))}
            </section>
          )}

          {dashboard.actionQueue.unshippedOrders.length > 0 && (
            <section className="card" style={{ borderColor: "var(--amber)" }}>
              <h2>Ready to Ship (Platform Prepaid Labels)</h2>
              {dashboard.actionQueue.unshippedOrders.map((o) => (
                <div
                  key={o.orderId}
                  className="row-between"
                  style={{ padding: "8px 0", borderTop: "1px solid var(--border)" }}
                >
                  <div>
                    <strong>
                      {o.orderId} · {o.platform.toUpperCase()} (${o.soldPrice})
                    </strong>
                    <div className="tiny">{o.itemTitle}</div>
                  </div>
                  <button
                    type="button"
                    className="btn primary small"
                    disabled={busyId === o.orderId}
                    onClick={() => generatePrepaidLabel(o.orderId)}
                  >
                    Prepaid Label
                  </button>
                </div>
              ))}
            </section>
          )}

          <section className="card">
            <h2>Active Inventory</h2>
            {(dashboard.activeInventory ?? []).map((item) => (
              <div
                key={item.sku}
                style={{
                  borderTop: "1px solid var(--border)",
                  paddingTop: 10,
                  marginTop: 10,
                }}
              >
                <div className="row-between">
                  <strong>{item.title}</strong>
                  <button
                    type="button"
                    className="btn small"
                    disabled={busyId === item.sku}
                    onClick={() => quickRecordSale(item.sku, item.targetPrice)}
                  >
                    Mark Sold
                  </button>
                </div>
                <div className="tiny">
                  {item.sku} · Cost ${item.costOfGoods} · List ${item.targetPrice} ·
                  Auto-Accept ${item.autoAcceptPrice} · Floor ${item.floorPrice}
                </div>
                <div className="pill-row" style={{ marginTop: 6 }}>
                  {item.activePlatforms.map((p) => (
                    <span key={p} className="pill">
                      {p}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </section>

          <section className="card">
            <h2>Sold Items</h2>
            {(dashboard.recentSales ?? []).map((s) => (
              <div
                key={s.orderId}
                style={{
                  borderTop: "1px solid var(--border)",
                  paddingTop: 8,
                  marginTop: 8,
                }}
              >
                <div className="row-between">
                  <strong>
                    {s.itemTitle} ({s.platform})
                  </strong>
                  <span style={{ color: "#86efac", fontWeight: 700 }}>
                    +${s.netProfit.toFixed(2)}
                  </span>
                </div>
                <div className="tiny">
                  Sold ${s.soldPrice} − Fee ${s.platformFee} − Label ${s.shippingLabelCost}{" "}
                  − COGS ${s.costOfGoods} · {s.status}
                </div>
              </div>
            ))}
          </section>
        </>
      )}

      <nav className="bottom-nav">
        <button
          type="button"
          className={`nav-btn ${tab === "list" ? "active" : ""}`}
          onClick={() => setTab("list")}
        >
          <span>List Item</span>
        </button>
        <button
          type="button"
          className={`nav-btn ${tab === "inbox" ? "active" : ""}`}
          onClick={() => {
            setTab("inbox");
            refreshInbox();
          }}
        >
          <span>
            Offers
            {inbox.length > 0 && <span className="badge-count">{inbox.length}</span>}
          </span>
        </button>
        <button
          type="button"
          className={`nav-btn ${tab === "profit" ? "active" : ""}`}
          onClick={() => {
            setTab("profit");
            refreshDashboard();
          }}
        >
          <span>
            Profit
            {urgentCount > 0 && <span className="badge-count">{urgentCount}</span>}
          </span>
        </button>
      </nav>
    </div>
  );
}
