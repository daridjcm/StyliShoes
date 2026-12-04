import { join, resolve, sep } from "path";
import * as auth from "./server/controllers/auth.controller.js";
import * as products from "./server/controllers/product.controller.js";
import * as purchases from "./server/controllers/purchase.controller.js";
import { safely } from "./server/lib/http.js";
import { DIST_DIR, IMAGES_DIR, IMAGES_URL } from "./server/lib/paths.js";

const PORT = 3000;
const port = Number(process.env.PORT ?? PORT);
const host = process.env.HOST ?? "127.0.0.1";
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}

const apiRoutes = {
  "POST /api/register": auth.registerUser,
  "POST /api/login": auth.loginUser,

  "GET /api/products": products.getProducts,
  "POST /api/products": products.createProduct,
  "PUT /api/products": products.updateProduct,
  "DELETE /api/products": products.deleteProduct,

  "POST /api/purchases": purchases.createPurchase,
  "GET /api/purchases": purchases.getPurchases,
  "GET /api/purchases/invoice": purchases.getInvoicePDF,
  "GET /api/purchases/latest": purchases.getLatestPurchaseId,
  "GET /api/admin/pedidos": purchases.getPendingPurchases,
  "GET /api/admin/purchases": purchases.getPendingPurchases,
};

/** Sirve únicamente archivos descendientes de `baseDir`, también ante rutas codificadas. */
async function serveStatic(baseDir, relativePath) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(relativePath);
  } catch {
    return null;
  }
  const resolvedBase = resolve(baseDir);
  const filePath = resolve(resolvedBase, decodedPath.replace(/^[/\\]+/, ""));
  if (filePath !== resolvedBase && !filePath.startsWith(`${resolvedBase}${sep}`)) return null;

  const file = Bun.file(filePath);
  return (await file.exists()) ? new Response(file) : null;
}

function addSecurityHeaders(response, isHttps) {
  const headers = new Headers(response.headers);
  headers.set("Content-Security-Policy", [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self' https://kit.fontawesome.com",
    "style-src 'self' 'unsafe-inline' https://ka-f.fontawesome.com",
    "font-src 'self' https://ka-f.fontawesome.com data:",
    "img-src 'self' data:",
    "connect-src 'self' https://ka-f.fontawesome.com",
  ].join("; "));
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "DENY");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (isHttps) headers.set("Strict-Transport-Security", "max-age=31536000");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

Bun.serve({
  port,
  hostname: host,
  async fetch(req) {
    const url = new URL(req.url);
    const { pathname } = url;

    const handler = apiRoutes[`${req.method} ${pathname}`];
    if (handler) {
      return addSecurityHeaders(await safely(`${req.method} ${pathname}`, () => handler(req, url)), url.protocol === "https:");
    }

    const purchaseMatch = pathname.match(/^\/api\/purchases\/(\d+)$/);
    if (req.method === "GET" && purchaseMatch) {
      return addSecurityHeaders(
        await safely("GET /api/purchases/:id", () => purchases.getPurchaseById(req, url, purchaseMatch[1])),
        url.protocol === "https:",
      );
    }

    if (req.method === "DELETE" && purchaseMatch) {
      return addSecurityHeaders(
        await safely("DELETE /api/purchases/:id", () => purchases.cancelPurchase(req, url, purchaseMatch[1])),
        url.protocol === "https:",
      );
    }

    const adminPurchaseMatch = pathname.match(/^\/api\/admin\/(?:pedidos|purchases)\/(\d+)$/);
    if (req.method === "PATCH" && adminPurchaseMatch) {
      return addSecurityHeaders(
        await safely("PATCH /api/admin/pedidos/:id", () => purchases.updatePurchaseStatus(req, url, adminPurchaseMatch[1])),
        url.protocol === "https:",
      );
    }

    if (pathname.startsWith("/api/")) {
      return addSecurityHeaders(Response.json({ error: "API route not found" }, { status: 404 }), url.protocol === "https:");
    }

    if (pathname.startsWith(`${IMAGES_URL}/`)) {
      const image = await serveStatic(IMAGES_DIR, pathname.slice(IMAGES_URL.length));
      if (image) return addSecurityHeaders(image, url.protocol === "https:");
    }

    if (pathname.startsWith("/assets/")) {
      const asset = await serveStatic(DIST_DIR, pathname.slice(1));
      if (asset) return addSecurityHeaders(asset, url.protocol === "https:");
    }

    // Cualquier otra ruta es del frontend (SPA): se resuelve en el navegador.
    const index = Bun.file(join(DIST_DIR, "index.html"));
    if (await index.exists()) {
      return addSecurityHeaders(
        new Response(index, { headers: { "Content-Type": "text/html" } }),
        url.protocol === "https:",
      );
    }

    return addSecurityHeaders(
      new Response("Frontend not built. Run `bun run build` first.", { status: 503 }),
      url.protocol === "https:",
    );
  },
});

console.log(`Server running on http://${host}:${port}`);
