/** Contexto de cada petición (IP del cliente y si la conexión es HTTPS), sin tocar el objeto Request. */
const contexts = new WeakMap();

export function setRequestContext(req, context) {
  contexts.set(req, context);
}

export function getRequestContext(req) {
  return contexts.get(req) ?? { ip: "unknown", secure: false };
}

/** Error con código HTTP: los controladores lo lanzan y el router lo convierte en respuesta. */
export class HttpError extends Error {
  constructor(status, message, headers = {}) {
    super(message);
    this.status = status;
    this.headers = headers;
  }
}

export const json = (data, status = 200, headers = {}) => Response.json(data, { status, headers });

/**
 * Lee el body como JSON; devuelve null si está vacío o es inválido.
 * Lanza 413 si el body supera `maxBytes`.
 */
export async function readJson(req, { maxBytes = 16 * 1024 } = {}) {
  const contentType = (req.headers.get("content-type") ?? "").split(";", 1)[0].trim().toLowerCase();
  if (contentType !== "application/json") {
    throw new HttpError(400, "A valid JSON request body is required");
  }
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new HttpError(413, "Request body too large");

  let text;
  try {
    text = await req.text();
  } catch {
    return null;
  }
  if (Buffer.byteLength(text) > maxBytes) throw new HttpError(413, "Request body too large");

  try {
    return text.trim() ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

/** Ejecuta un controlador y traduce cualquier error a una respuesta JSON. */
export async function safely(label, handler) {
  try {
    return await handler();
  } catch (error) {
    if (error instanceof HttpError) return json({ error: error.message }, error.status, error.headers);
    console.error(`Error in ${label}:`, error);
    return json({ error: "Internal server error" }, 500);
  }
}
