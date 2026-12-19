import { join } from "path";
import { mkdir, rm } from "fs/promises";
import { HttpError } from "../lib/http.js";
import { UPLOADS_DIR, UPLOADS_URL } from "../lib/paths.js";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 40_000_000;
const MAX_IMAGE_DIMENSION = 10_000;
const IMAGE_EXTENSIONS = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
};
const UPLOADED_NAME = /^product_\d+\.(jpg|png|gif|webp)$/;

function readUint16(bytes, offset, littleEndian = false) {
  return littleEndian
    ? bytes[offset] | (bytes[offset + 1] << 8)
    : (bytes[offset] << 8) | bytes[offset + 1];
}

function readUint32(bytes, offset) {
  return (bytes[offset] * 0x1000000) +
    (bytes[offset + 1] << 16) +
    (bytes[offset + 2] << 8) +
    bytes[offset + 3];
}

function validDimensions(width, height) {
  return Number.isSafeInteger(width) && Number.isSafeInteger(height) &&
    width > 0 && height > 0 &&
    width <= MAX_IMAGE_DIMENSION && height <= MAX_IMAGE_DIMENSION &&
    width * height <= MAX_IMAGE_PIXELS;
}

function validatePng(bytes) {
  if (bytes.length < 33) return false;
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!signature.every((byte, index) => bytes[index] === byte)) return false;
  if (String.fromCharCode(...bytes.slice(12, 16)) !== "IHDR") return false;

  const width = readUint16(bytes, 16) * 65536 + readUint16(bytes, 18);
  const height = readUint16(bytes, 20) * 65536 + readUint16(bytes, 22);
  let sawEnd = false;
  for (let offset = 8; offset + 12 <= bytes.length;) {
    const length = readUint32(bytes, offset);
    if (length > bytes.length || offset + 12 + length > bytes.length) return false;
    const type = String.fromCharCode(...bytes.slice(offset + 4, offset + 8));
    if (type === "IEND" && length === 0) {
      sawEnd = true;
      break;
    }
    offset += 12 + length;
  }
  return validDimensions(width, height) && sawEnd;
}

function validateJpeg(bytes) {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  let offset = 2;
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset++;
      continue;
    }
    while (offset < bytes.length && bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xd9 || marker === 0xda) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd9)) continue;
    if (offset + 1 >= bytes.length) return false;
    const length = readUint16(bytes, offset);
    if (length < 2 || offset + length > bytes.length) return false;
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      if (length < 7 || offset + 5 >= bytes.length) return false;
      const height = readUint16(bytes, offset + 3);
      const width = readUint16(bytes, offset + 5);
      return validDimensions(width, height);
    }
    offset += length;
  }
  return false;
}

function validateGif(bytes) {
  if (bytes.length < 14) return false;
  const signature = String.fromCharCode(...bytes.slice(0, 6));
  if (!/^GIF8[79]a$/.test(signature)) return false;
  const width = readUint16(bytes, 6, true);
  const height = readUint16(bytes, 8, true);
  return validDimensions(width, height) && bytes.includes(0x3b);
}

function validateWebp(bytes) {
  if (bytes.length < 30) return false;
  if (String.fromCharCode(...bytes.slice(0, 4)) !== "RIFF" ||
      String.fromCharCode(...bytes.slice(8, 12)) !== "WEBP") return false;
  const riffSize = readUint16(bytes, 4, true) + (bytes[6] << 16) + (bytes[7] << 24);
  if (riffSize + 8 > bytes.length) return false;

  const chunk = String.fromCharCode(...bytes.slice(12, 16));
  if (chunk === "VP8X" && bytes.length >= 30) {
    const width = 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16);
    const height = 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16);
    return validDimensions(width, height);
  }
  if (chunk === "VP8 " && bytes.length >= 30) {
    const width = readUint16(bytes, 26, true) & 0x3fff;
    const height = readUint16(bytes, 28, true) & 0x3fff;
    return validDimensions(width, height);
  }
  if (chunk === "VP8L" && bytes.length >= 25) {
    const value = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24);
    const width = (value & 0x3fff) + 1;
    const height = ((value >>> 14) & 0x3fff) + 1;
    return validDimensions(width, height);
  }
  return false;
}

/**
 * Devuelve el archivo si es una imagen válida, null si el formulario no trae
 * archivo, y lanza 400 si trae algo que no es una imagen.
 */
export async function pickImage(file) {
  if (!(file instanceof File) || file.size === 0) return null;
  if (!IMAGE_EXTENSIONS[file.type] || file.size > MAX_IMAGE_SIZE) {
    throw new HttpError(400, "Use a JPEG, PNG, GIF or WebP image smaller than 5 MB");
  }
  const nameParts = String(file.name ?? "").split(".");
  const allowedNameExtension = IMAGE_EXTENSIONS[file.type];
  const allowedNameExtensions = file.type === "image/jpeg"
    ? new Set(["jpg", "jpeg"])
    : new Set([allowedNameExtension]);
  if (
    !file.name ||
    file.name.length > 255 ||
    /[/\\]/.test(file.name) ||
    nameParts.length !== 2 ||
    nameParts[0].length === 0 ||
    !allowedNameExtensions.has(nameParts[1].toLowerCase())
  ) {
    throw new HttpError(400, "Use an image with a single safe filename and matching extension");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const validators = {
    "image/jpeg": validateJpeg,
    "image/png": validatePng,
    "image/gif": validateGif,
    "image/webp": validateWebp,
  };
  if (!validators[file.type](bytes)) {
    throw new HttpError(400, "The uploaded file is not a valid supported image");
  }
  return file;
}

/** Guarda la imagen como product_<id>.<ext> en `uploads/` y devuelve su URL pública. */
export async function saveProductImage(productId, file) {
  const extension = IMAGE_EXTENSIONS[file.type];
  const fileName = `product_${productId}.${extension}`;
  await mkdir(UPLOADS_DIR, { recursive: true });
  await Bun.write(join(UPLOADS_DIR, fileName), file);
  return `${UPLOADS_URL}/${fileName}`;
}

/**
 * Elimina una imagen subida por el panel. Solo borra archivos con el nombre
 * generado por el servidor dentro de `uploads/`; nunca toca `src/images`.
 */
export async function removeUploadedImage(imageUrl) {
  if (!imageUrl?.startsWith(`${UPLOADS_URL}/`)) return;
  const fileName = imageUrl.slice(UPLOADS_URL.length + 1);
  if (!UPLOADED_NAME.test(fileName)) return;
  await rm(join(UPLOADS_DIR, fileName), { force: true });
}
