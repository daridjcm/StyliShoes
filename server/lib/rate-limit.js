/**
 * Límite de peticiones en memoria (ventana fija).
 * Nota: el contador vive en el proceso. Con varias instancias del servidor
 * habría que moverlo a un almacén compartido (por ejemplo, Redis).
 */
const buckets = new Map();

function sweep(now) {
  for (const [key, bucket] of buckets) {
    if (bucket.reset <= now) buckets.delete(key);
  }
}

/**
 * Registra un intento para `key`.
 * Devuelve 0 si el intento está permitido; si no, los segundos hasta que se pueda reintentar.
 */
export function hitLimit(key, { max, windowMs }) {
  const now = Date.now();
  if (buckets.size > 10_000) sweep(now);

  let bucket = buckets.get(key);
  if (!bucket || bucket.reset <= now) {
    bucket = { count: 0, reset: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count <= max) return 0;
  return Math.ceil((bucket.reset - now) / 1000);
}
