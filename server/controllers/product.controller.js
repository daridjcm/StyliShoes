import { HttpError, getRequestContext, json } from "../lib/http.js";
import { requireAdmin } from "../lib/auth.js";
import { ProductRepository } from "../repositories/ProductRepo.ts";
import { pickImage, removeUploadedImage, saveProductImage } from "../services/image.service.js";
import { recordAudit } from "../services/audit.service.js";

const SINGLE_SIZE_FORMAT = /^\d+$/;
const PRICE_FORMAT = /^\d{1,8}(?:\.\d{1,2})?$/;
const MAX_PRICE = 99_999_999.99;
const MAX_STOCK = 4_294_967_295;

function validateProduct(data, { partial = false } = {}) {
  const requiredTextFields = ["name", "category", "description", "price"];
  if (!partial && requiredTextFields.some((field) => typeof data[field] !== "string" || !data[field].trim())) {
    throw new HttpError(400, "Product name, category, description and price are required");
  }
  if (data.name != null && (typeof data.name !== "string" || !data.name.trim() || data.name.length > 255)) {
    throw new HttpError(400, "Invalid product name");
  }
  if (data.category != null && !["men", "women"].includes(data.category)) {
    throw new HttpError(400, "Invalid product category");
  }
  if (data.description != null && (typeof data.description !== "string" || data.description.length > 60000)) {
    throw new HttpError(400, "Invalid product description");
  }
  if (data.sizes != null) {
    if (!Array.isArray(data.sizes) || data.sizes.length > 100) {
      throw new HttpError(400, "Invalid product sizes");
    }
    const seen = new Set();
    for (const item of data.sizes) {
      const hasStock = Object.hasOwn(item ?? {}, "stock");
      if (
        !item ||
        typeof item.size !== "string" ||
        item.size.length > 255 ||
        !SINGLE_SIZE_FORMAT.test(item.size) ||
        (!partial && !hasStock) ||
        (hasStock && (
          !Number.isSafeInteger(item.stock) ||
          item.stock < 0 ||
          item.stock > MAX_STOCK
        )) ||
        seen.has(item.size)
      ) {
        throw new HttpError(400, "Each size must be unique and have a valid non-negative stock when provided");
      }
      seen.add(item.size);
    }
  }
  if (!partial && (!Array.isArray(data.sizes) || data.sizes.length === 0)) {
    throw new HttpError(400, "At least one product size is required");
  }
  if (data.price != null) {
    const price = Number(data.price);
    if (!PRICE_FORMAT.test(String(data.price)) || !Number.isFinite(price) || price <= 0 || price > MAX_PRICE) {
      throw new HttpError(400, "Product price must be positive and have at most two decimal places");
    }
  }
}

function productId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, "Invalid product ID");
  return id;
}

async function readProductForm(req) {
  const contentType = (req.headers.get("content-type") ?? "").split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "multipart/form-data") {
    throw new HttpError(400, "Product writes require multipart/form-data");
  }
  let form;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, "Malformed multipart form");
  }
  const allowedFields = new Set(["id", "name", "category", "description", "sizes", "price", "image"]);
  const seenFields = new Set();
  for (const [field] of form.entries()) {
    if (!allowedFields.has(field)) throw new HttpError(400, "Unknown product fields");
    if (seenFields.has(field)) throw new HttpError(400, "Duplicate product fields");
    seenFields.add(field);
  }
  const sizesText = form.get("sizes");
  let sizes;
  if (sizesText !== null) {
    if (typeof sizesText !== "string") throw new HttpError(400, "Invalid product sizes");
    try {
      sizes = JSON.parse(sizesText);
    } catch {
      throw new HttpError(400, "Invalid product sizes");
    }
  }
  return {
    id: form.get("id"),
    name: form.get("name"),
    category: form.get("category"),
    description: form.get("description"),
    sizes,
    price: form.get("price"),
    image: await pickImage(form.get("image")),
  };
}

export async function getProducts(_req, url) {
  const id = url.searchParams.get("id");
  if (!id) return json({ products: await ProductRepository.list() });

  const product = await ProductRepository.findById(productId(id));
  if (!product) throw new HttpError(404, "Product not found");
  return json({ product });
}

export async function createProduct(req) {
  const admin = await requireAdmin(req);
  const { image, ...data } = await readProductForm(req);
  validateProduct(data);
  const id = await ProductRepository.create(data);

  if (image) await ProductRepository.setImage(id, await saveProductImage(id, image));
  await recordAudit({ userId: admin.id, action: "product.create", entity: "product", entityId: id, ip: getRequestContext(req).ip });
  return json({ message: "Product saved successfully!" }, 201);
}

export async function updateProduct(req) {
  const admin = await requireAdmin(req);
  const { id, image, ...data } = await readProductForm(req);
  if (!id) throw new HttpError(400, "Missing product ID for update");
  const validId = productId(id);
  validateProduct(data, { partial: true });

  const current = await ProductRepository.findById(validId);
  if (!current) throw new HttpError(404, "Product not found");

  // Usa el id validado (no el texto crudo del formulario) para nombrar la imagen.
  const image_url = image ? await saveProductImage(validId, image) : current.image_url;
  await ProductRepository.update(validId, { ...data, image_url });
  if (image && current.image_url !== image_url) await removeUploadedImage(current.image_url);

  await recordAudit({ userId: admin.id, action: "product.update", entity: "product", entityId: validId, ip: getRequestContext(req).ip });
  return json({ message: "Product modified successfully!" });
}

export async function deleteProduct(req) {
  const admin = await requireAdmin(req);
  const contentType = (req.headers.get("content-type") ?? "").split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "multipart/form-data") {
    throw new HttpError(400, "Product writes require multipart/form-data");
  }
  let form;
  try {
    form = await req.formData();
  } catch {
    throw new HttpError(400, "Malformed multipart form");
  }
  for (const [field] of form.entries()) {
    if (field !== "id") throw new HttpError(400, "Unknown product fields");
  }
  const id = form.get("id");
  if (!id) throw new HttpError(400, "Missing product ID");

  const validId = productId(id);
  const current = await ProductRepository.findById(validId);
  if (!current) throw new HttpError(404, "Product not found");

  try {
    await ProductRepository.delete(validId);
  } catch (error) {
    if (error?.code === "ER_ROW_IS_REFERENCED_2") {
      throw new HttpError(409, "Products included in an invoice cannot be deleted");
    }
    throw error;
  }
  await removeUploadedImage(current.image_url);
  await recordAudit({ userId: admin.id, action: "product.delete", entity: "product", entityId: validId, ip: getRequestContext(req).ip });
  return json({ message: "Product deleted successfully!" });
}
