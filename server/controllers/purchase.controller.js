import { HttpError, getRequestContext, json } from "../lib/http.js";
import { requireAdmin, requireUser } from "../lib/auth.js";
import {
  InsufficientStockError,
  InvalidPurchaseError,
  PurchaseRepository,
} from "../repositories/PurchaseRepo.ts";
import { buildInvoicePdf } from "../services/invoice.service.js";
import { recordAudit } from "../services/audit.service.js";
import { readJson } from "../lib/http.js";

function positiveId(value, message = "Invalid purchase ID") {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, message);
  return id;
}

export async function createPurchase(req) {
  const user = await requireUser(req);
  const body = await readJson(req);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "A valid JSON request body is required");
  }
  if (Object.keys(body).some((key) => key !== "items")) {
    throw new HttpError(400, "Unknown purchase fields");
  }
  const { items } = body ?? {};
  if (!Array.isArray(items) || items.length === 0 || items.length > 100) {
    throw new HttpError(400, "Missing order data");
  }

  let totalQuantity = 0;
  const purchaseItems = [];
  for (const item of items) {
    const id_product = positiveId(item?.id_product, "Invalid product ID");
    if (!Number.isSafeInteger(item?.quantity) || item.quantity < 1 || item.quantity > 100) {
      throw new HttpError(400, "Invalid product quantity");
    }
    if (typeof item.size !== "string" || !/^\d{1,255}$/.test(item.size)) {
      throw new HttpError(400, "A valid product size is required");
    }
    totalQuantity += item.quantity;
    purchaseItems.push({ id_product, size: item.size, quantity: item.quantity });
  }
  if (totalQuantity > 100) throw new HttpError(400, "Order quantity exceeds the supported limit");

  let id_purchase;
  try {
    id_purchase = await PurchaseRepository.createWithItems(user.id, purchaseItems);
  } catch (error) {
    if (error instanceof InsufficientStockError) throw new HttpError(409, error.message);
    if (error instanceof InvalidPurchaseError) throw new HttpError(400, error.message);
    throw error;
  }
  return json({ message: "Purchase registered successfully!", id_purchase }, 201);
}

export async function getPurchases(req) {
  const user = await requireUser(req);
  const purchases = await PurchaseRepository.listByCustomer(user.id);
  return json({ purchases });
}

export async function getLatestPurchaseId(req) {
  const user = await requireUser(req);
  const id_purchase = await PurchaseRepository.latestIdByCustomer(user.id);
  if (id_purchase === null) throw new HttpError(404, "No purchases");
  return json({ id_purchase });
}

export async function getPurchaseById(req, _url, id) {
  const user = await requireUser(req);
  const purchase = await PurchaseRepository.findForCustomer(positiveId(id), user.id);
  if (!purchase) throw new HttpError(404, "Purchase not found");
  return json({ purchase });
}

export async function getInvoicePDF(req, url) {
  const user = await requireUser(req);
  const idPurchase = positiveId(url.searchParams.get("id"));

  const purchase = await PurchaseRepository.findForCustomer(idPurchase, user.id);
  if (!purchase) throw new HttpError(404, "Invoice not found or unauthorized");

  return new Response(await buildInvoicePdf(purchase), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename=invoice_${idPurchase}.pdf`,
    },
  });
}

export async function cancelPurchase(req, _url, id) {
  const user = await requireUser(req);
  const updated = await PurchaseRepository.updatePendingStatus(positiveId(id), user.id, "cancelled");
  if (!updated) {
    const purchase = await PurchaseRepository.findStatusById(Number(id));
    if (!purchase || purchase.id_customer !== user.id) throw new HttpError(404, "Purchase not found");
    throw new HttpError(409, "Only pending purchases can be canceled");
  }
  return json({ message: "Purchase canceled successfully" });
}

export async function completePurchase(req, _url, id) {
  const user = await requireUser(req);
  const purchaseId = positiveId(id);

  const body = await readJson(req);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "A valid JSON request body is required");
  }
  if (Object.keys(body).some((key) => key !== "status")) {
    throw new HttpError(400, "Unknown completion fields");
  }
  if (body?.status !== "completed") {
    throw new HttpError(400, 'status must be "completed"');
  }

  const result = await PurchaseRepository.completePurchaseForCustomer(purchaseId, user.id);
  if (!result.ok) {
    if (result.reason === "not_found") throw new HttpError(404, "Purchase not found");
    if (result.reason === "forbidden") {
      throw new HttpError(404, "Purchase not found");
    }
    throw new HttpError(409, "Only accepted purchases can be completed");
  }

  return json({
    message: "Purchase completed successfully",
    purchase: result.purchase,
    id_purchase: result.purchase.id_purchase,
    status: result.purchase.status,
  });
}

export async function getPendingPurchases(req) {
  await requireAdmin(req);
  const purchases = await PurchaseRepository.listPending();
  return json({ purchases });
}

export async function updatePurchaseStatus(req, _url, id) {
  const admin = await requireAdmin(req);
  const body = await readJson(req);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "A valid JSON request body is required");
  }
  if (Object.keys(body).some((key) => key !== "status")) {
    throw new HttpError(400, "Unknown status fields");
  }
  if (!["accepted", "declined"].includes(body?.status)) {
    throw new HttpError(400, 'status must be "accepted" or "declined"');
  }

  const purchaseId = positiveId(id);
  const updated = await PurchaseRepository.updatePendingStatus(purchaseId, null, body.status);
  if (!updated) {
    if (!(await PurchaseRepository.findStatusById(purchaseId))) throw new HttpError(404, "Purchase not found");
    throw new HttpError(409, "Only pending purchases can be updated");
  }
  await recordAudit({ userId: admin.id, action: "purchase.status", entity: "purchase", entityId: purchaseId, ip: getRequestContext(req).ip });
  return json({ message: "Purchase status updated successfully", status: body.status });
}
