import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Hono } from "hono";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PRIVATE_UPLOAD_DIR = path.join(__dirname, ".private-uploads");
const DIST_DIR = path.join(__dirname, "dist");

const AGENT_URL = (process.env.AGENT_URL ?? "http://127.0.0.1:3000").replace(/\/+$/, "");
const AGENT_BEARER = process.env.AGENT_BEARER_TOKEN ?? "";
const WEB_ACCESS_TOKEN = process.env.WEB_ACCESS_TOKEN ?? "";
const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? "0.0.0.0";

const ALLOWED_TOOLS = new Set([
  "price_and_comps",
  "manage_inventory",
  "crosspost_listing",
  "handle_sales_inbox",
  "record_sale_and_ship",
  "profit_dashboard",
]);

const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
};

const MAX_PHOTO_BYTES = 12 * 1024 * 1024;
const MAX_PHOTOS_PER_UPLOAD = 8;

async function ensurePrivateUploadDir() {
  await fs.mkdir(PRIVATE_UPLOAD_DIR, { recursive: true, mode: 0o700 });
}

async function callAgentTool(toolName: string, input: Record<string, unknown>) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
  };
  if (AGENT_BEARER) {
    headers.authorization = `Bearer ${AGENT_BEARER}`;
  }

  const res = await fetch(`${AGENT_URL}/v1/tools/${encodeURIComponent(toolName)}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ input }),
  });

  const text = await res.text();
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { ok: false, error: text || `HTTP ${res.status}` };
  }

  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      error:
        typeof parsed === "object" && parsed !== null && "message" in parsed
          ? String((parsed as { message?: unknown }).message)
          : `Agent backend returned HTTP ${res.status}`,
      raw: parsed,
    };
  }

  return parsed as Record<string, unknown>;
}

const app = new Hono();

// Privacy headers on every response (photos and drafts are never indexed or publicly cached)
app.use("*", async (c, next) => {
  await next();
  c.header("X-Robots-Tag", "noindex, nofollow");
  if (c.req.path.startsWith("/api/")) {
    c.header("Cache-Control", "private, no-store");
  }
});

// Optional shared-token gate when WEB_ACCESS_TOKEN is configured
app.use("/api/*", async (c, next) => {
  if (!WEB_ACCESS_TOKEN || c.req.path === "/api/health") {
    await next();
    return;
  }
  const provided =
    c.req.header("x-access-token") ??
    c.req.query("token") ??
    "";
  if (provided !== WEB_ACCESS_TOKEN) {
    return c.json({ ok: false, error: "Unauthorized — set x-access-token." }, 401);
  }
  await next();
});

app.get("/api/health", async (c) => {
  let agentConnected = false;
  let agentError: string | null = null;
  try {
    const res = await fetch(`${AGENT_URL}/v1/info`);
    agentConnected = res.ok;
    if (!res.ok) agentError = `HTTP ${res.status}`;
  } catch (err) {
    agentError = err instanceof Error ? err.message : "Agent backend unreachable";
  }

  return c.json({
    ok: true,
    agentUrl: AGENT_URL,
    agentConnected,
    agentError,
    ebayEnv: process.env.EBAY_ENV === "production" ? "production" : "sandbox",
    ebaySandboxNote:
      "eBay starts in Sandbox mode (eBay's free test environment with fake listings and fake money).",
    photosPrivate: true,
  });
});

app.post("/api/photos", async (c) => {
  await ensurePrivateUploadDir();
  const body = await c.req.parseBody({ all: true });
  const raw = body["photos"] ?? body["photo"];
  const files = Array.isArray(raw) ? raw : raw ? [raw] : [];

  if (files.length === 0) {
    return c.json({ ok: false, error: "No image files received." }, 400);
  }
  if (files.length > MAX_PHOTOS_PER_UPLOAD) {
    return c.json(
      { ok: false, error: `Maximum ${MAX_PHOTOS_PER_UPLOAD} photos per upload.` },
      400
    );
  }

  const saved: Array<{
    id: string;
    name: string;
    mime: string;
    sizeBytes: number;
    previewUrl: string;
  }> = [];

  for (const item of files) {
    if (!(item instanceof File)) continue;
    const ext = ALLOWED_MIME[item.type.toLowerCase()];
    if (!ext) {
      return c.json(
        { ok: false, error: `Unsupported image type '${item.type || "unknown"}'. Use JPG, PNG, WebP, or HEIC.` },
        400
      );
    }
    if (item.size > MAX_PHOTO_BYTES) {
      return c.json(
        { ok: false, error: `Photo '${item.name}' exceeds 12MB limit.` },
        400
      );
    }

    const id = `${crypto.randomUUID()}.${ext}`;
    const dest = path.join(PRIVATE_UPLOAD_DIR, id);
    const bytes = Buffer.from(await item.arrayBuffer());
    await fs.writeFile(dest, bytes, { mode: 0o600 });

    saved.push({
      id,
      name: item.name || id,
      mime: item.type,
      sizeBytes: bytes.length,
      previewUrl: `/api/photos/${encodeURIComponent(id)}`,
    });
  }

  return c.json({
    ok: true,
    privacyNote: "Saved privately on your local server only (never uploaded publicly).",
    photos: saved,
  });
});

app.get("/api/photos/:id", async (c) => {
  const id = c.req.param("id");
  if (!/^[a-f0-9-]+\.(jpg|jpeg|png|webp|heic|heif)$/i.test(id)) {
    return c.json({ ok: false, error: "Invalid photo id." }, 400);
  }
  const filePath = path.join(PRIVATE_UPLOAD_DIR, id);
  try {
    const bytes = await fs.readFile(filePath);
    const ext = path.extname(id).toLowerCase();
    const contentType =
      ext === ".png"
        ? "image/png"
        : ext === ".webp"
          ? "image/webp"
          : ext === ".heic" || ext === ".heif"
            ? "image/heic"
            : "image/jpeg";
    return new Response(bytes, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex, nofollow",
      },
    });
  } catch {
    return c.json({ ok: false, error: "Photo not found." }, 404);
  }
});

app.post("/api/tools/:toolName", async (c) => {
  const toolName = c.req.param("toolName");
  if (!ALLOWED_TOOLS.has(toolName)) {
    return c.json({ ok: false, error: `Unknown tool '${toolName}'.` }, 404);
  }
  let input: Record<string, unknown> = {};
  try {
    const json = (await c.req.json()) as { input?: Record<string, unknown> } | Record<string, unknown>;
    input =
      "input" in json && typeof json.input === "object" && json.input !== null
        ? (json.input as Record<string, unknown>)
        : (json as Record<string, unknown>);
  } catch {
    input = {};
  }

  try {
    const response = await callAgentTool(toolName, input);
    return c.json(response);
  } catch (err) {
    return c.json(
      {
        ok: false,
        error: `Could not reach agent backend at ${AGENT_URL}. Start it with 'npm run phone'. (${err instanceof Error ? err.message : String(err)})`,
      },
      502
    );
  }
});

// Serve built PWA static assets when dist/ exists
app.use(
  "/*",
  serveStatic({
    root: path.relative(process.cwd(), DIST_DIR) || "./dist",
  })
);

app.get("*", async (c) => {
  try {
    const html = await fs.readFile(path.join(DIST_DIR, "index.html"), "utf8");
    return c.html(html);
  } catch {
    return c.text(
      "Phone UI not built yet. Run 'npm run build' in web/ or use Vite dev server on :5173.",
      503
    );
  }
});

function getLanIps(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const entries of Object.values(nets)) {
    for (const net of entries ?? []) {
      if (net.family === "IPv4" && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

serve({ fetch: app.fetch, port: PORT, hostname: HOST }, (info) => {
  const lanIps = getLanIps();
  console.log(`[phone-ui] Hono server listening on http://127.0.0.1:${info.port}`);
  for (const ip of lanIps) {
    console.log(`[phone-ui] Open on your phone (same Wi-Fi/Tailscale): http://${ip}:${info.port}`);
  }
  console.log(`[phone-ui] agent backend: ${AGENT_URL}`);
});
