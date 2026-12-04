import { join } from "path";
import { HttpError } from "../lib/http.js";
import { IMAGES_DIR, IMAGES_URL } from "../lib/paths.js";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const IMAGE_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
};

/**
 * Devuelve el archivo si es una imagen válida, null si el formulario no trae
 * archivo, y lanza 400 si trae algo que no es una imagen.
 */
export async function pickImage(file) {
  if (!(file instanceof File) || file.size === 0) return null;
  if (!IMAGE_EXTENSIONS[file.type] || file.size > MAX_IMAGE_SIZE) {
    throw new HttpError(400, "Use a JPEG, PNG, GIF or WebP image smaller than 5 MB");
  }
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const validSignature = {
    "image/jpeg": bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
    "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte),
    "image/gif": String.fromCharCode(...bytes.slice(0, 6)).match(/^GIF8[79]a$/),
    "image/webp": String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP",
  }[file.type];
  if (!validSignature) throw new HttpError(400, "The uploaded file content does not match its image type");
  return file;
}

/** Guarda la imagen como product_<id>.<ext> y devuelve la URL pública. */
export async function saveProductImage(productId, file) {
  const extension = IMAGE_EXTENSIONS[file.type];
  const fileName = `product_${productId}.${extension}`;
  await Bun.write(join(IMAGES_DIR, fileName), file);
  return `${IMAGES_URL}/${fileName}`;
}
