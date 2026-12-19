import { join, resolve, sep } from "path";
import * as auth from "./server/controllers/auth.controller.js";
import * as contact from "./server/controllers/contact.controller.js";
import * as products from "./server/controllers/product.controller.js";
import * as purchases from "./server/controllers/purchase.controller.js";
import { getJwtSecret, TRUST_PROXY } from "./server/lib/config.js";
import { safely, setRequestContext, json } from "./server/lib/http.js";
import { DIST_DIR, IMAGES_DIR, IMAGES_URL, UPLOADS_DIR, UPLOADS_URL } from "./server/lib/paths.js";

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be an integer between 1 and 65535");
}
// Falla al arrancar si JWT_SECRET falta o es demasiado corto (SEC-13).
getJwtSecret();

// Imagen de 5 MB más la sobrecarga multipart. Ninguna petición puede ser mayor.
const MAX_BODY_BYTES = 6 * 1024 * 1024;
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const apiRoutes = {
  "POST /api/register": auth.registerUser,
  "POST /api/login": auth.loginUser,
  "POST /api/logout": auth.logoutUser,
  "GET /api/me": auth.currentUser,
  "POST /api/contact": contact.createContactMessage,

  "GET /api/products": products.getProducts,
  "POST /api/products": products.createProduct,
  "PUT /api/products": products.updateProduct,
  "DELETE /api/products": products.deleteProduct,

  "POST /api/purchases": purchases.createPurchase,
  "GET /api/purchases": purchases.getPurchases,
  "GET /api/purchases/invoice": purchases.getInvoicePDF,
  "GET /api/purchases/latest": purchases.getLatestPurchaseId,
  "GET /api/admin/purchases": purchases.getPendingPurchases,
};

/** Rutas con identificador en la URL. */
const idRoutes = [
  { method: "GET", pattern: /^\/api\/purchases\/(\d+)$/, handler: purchases.getPurchaseById },
  { method: "DELETE", pattern: /^\/api\/purchases\/(\d+)$/, handler: purchases.cancelPurchase },
  {
    method: "PATCH",
    pattern: /^\/api\/purchases\/(\d+)\/complete$/,
    handler: purchases.completePurchase,
  },
  { method: "PATCH", pattern: /^\/api\/admin\/purchases\/(\d+)$/, handler: purchases.updatePurchaseStatus },
];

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

/** IP del cliente. Con proxy de confianza se usa la última entrada de X-Forwarded-For (la que añadió el proxy). */
function clientIp(req, server) {
  if (TRUST_PROXY) {
    const forwarded = req.headers.get("x-forwarded-for");
    if (forwarded) return forwarded.split(",").pop().trim();
  }
  return server.requestIP(req)?.address ?? "unknown";
}

/** true si el cliente llegó por HTTPS (directo o mediante proxy de confianza). */
function isSecureRequest(req, url) {
  if (TRUST_PROXY) return req.headers.get("x-forwarded-proto") === "https";
  return url.protocol === "https:";
}

/** Protección CSRF: si el navegador envía Origin, debe coincidir con el host actual. */
function originAllowed(req, secure) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  return origin === `${secure ? "https" : "http"}://${req.headers.get("host")}`;
}

function securityHeaders(pathname, secure) {
  const headers = {
    "Content-Security-Policy": [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      "img-src 'self' data:",
      "connect-src 'self'",
    ].join("; "),
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
  };
  if (secure) headers["Strict-Transport-Security"] = "max-age=31536000";
  // Las respuestas de la API contienen datos personales y facturas: no se guardan en caché.
  if (pathname.startsWith("/api/")) headers["Cache-Control"] = "no-store";
  return headers;
}

function withHeaders(response, headers) {
  const merged = new Headers(response.headers);
  for (const [name, value] of Object.entries(headers)) merged.set(name, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: merged });
}

async function route(req, url) {
  const { pathname } = url;
  const key = `${req.method} ${pathname}`;

  const handler = apiRoutes[key];
  if (handler) return safely(key, () => handler(req, url));

  for (const { method, pattern, handler: idHandler } of idRoutes) {
    const match = pathname.match(pattern);
    if (req.method === method && match) {
      return safely(`${method} ${pathname}`, () => idHandler(req, url, match[1]));
    }
  }

  if (pathname.startsWith("/api/")) return json({ error: "API route not found" }, 404);

  if (pathname.startsWith(`${IMAGES_URL}/`)) {
    const file = await serveStatic(IMAGES_DIR, pathname.slice(IMAGES_URL.length));
    if (file) return file;
  }
  if (pathname.startsWith(`${UPLOADS_URL}/`)) {
    const file = await serveStatic(UPLOADS_DIR, pathname.slice(UPLOADS_URL.length));
    if (file) return file;
  }
  if (pathname.startsWith("/assets/")) {
    const file = await serveStatic(DIST_DIR, pathname.slice(1));
    if (file) return file;
  }

  // Cualquier otra ruta es del frontend (SPA): se resuelve en el navegador.
  const index = Bun.file(join(DIST_DIR, "index.html"));
  if (await index.exists()) {
    return new Response(index, { headers: { "Content-Type": "text/html" } });
  }
  return new Response("Frontend not built. Run `bun run build` first.", { status: 503 });
}

Bun.serve({
  port,
  hostname: host,
  maxRequestBodySize: MAX_BODY_BYTES,
  async fetch(req, server) {
    const url = new URL(req.url);
    const secure = isSecureRequest(req, url);
    setRequestContext(req, { ip: clientIp(req, server), secure });

    if (UNSAFE_METHODS.has(req.method) && url.pathname.startsWith("/api/") && !originAllowed(req, secure)) {
      return withHeaders(json({ error: "Cross-origin request blocked" }, 403), securityHeaders(url.pathname, secure));
    }
    return withHeaders(await route(req, url), securityHeaders(url.pathname, secure));
  },
});

console.log(`Server running on http://${host}:${port}`);
