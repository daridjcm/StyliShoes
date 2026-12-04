import { HttpError, json } from "../lib/http.js";
import { requireAdmin } from "../lib/auth.js";
import { ProductRepository } from "../repositories/ProductRepo.ts";
import { pickImage, saveProductImage } from "../services/image.service.js";

const SIZE_FORMAT = /^\d+(,\d+)*$/;
const PRICE_FORMAT = /^\d{1,8}(?:\.\d{1,2})?$/;
const MAX_PRICE = 99_999_999.99;

function validateProduct(data, { partial = false } = {}) {
  const required = ["name", "category", "description", "size", "price"];
  if (!partial && required.some((field) => typeof data[field] !== "string" || !data[field].trim())) {
    throw new HttpError(400, "Product name, category, description, size and price are required");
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
  if (data.size != null && (typeof data.size !== "string" || data.size.length > 255 || !SIZE_FORMAT.test(data.size))) {
    throw new HttpError(400, "Invalid product size");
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
  const form = await req.formData();
  return {
    id: form.get("id"),
    name: form.get("name"),
    category: form.get("category"),
    description: form.get("description"),
    size: form.get("size"),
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
  requireAdmin(req);
  const { image, ...data } = await readProductForm(req);
  validateProduct(data);
  const id = await ProductRepository.create(data);

  if (image) await ProductRepository.setImage(id, await saveProductImage(id, image));
  return json({ message: "Product saved successfully!" }, 201);
}

export async function updateProduct(req) {
  requireAdmin(req);
  const { id, image, ...data } = await readProductForm(req);
  if (!id) throw new HttpError(400, "Missing product ID for update");
  const validId = productId(id);
  validateProduct(data, { partial: true });

  const current = await ProductRepository.findById(validId);
  if (!current) throw new HttpError(404, "Product not found");

  const image_url = image ? await saveProductImage(id, image) : current.image_url;
  await ProductRepository.update(validId, { ...data, image_url });
  return json({ message: "Product modified successfully!" });
}

export async function deleteProduct(req) {
  requireAdmin(req);
  const id = (await req.formData()).get("id");
  if (!id) throw new HttpError(400, "Missing product ID");

  try {
    if (!(await ProductRepository.delete(productId(id)))) throw new HttpError(404, "Product not found");
  } catch (error) {
    if (error?.code === "ER_ROW_IS_REFERENCED_2") {
      throw new HttpError(409, "Products included in an invoice cannot be deleted");
    }
    throw error;
  }
  return json({ message: "Product deleted successfully!" });
}
