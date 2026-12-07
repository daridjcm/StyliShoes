/** Configuración de seguridad centralizada. Se lee una vez al arrancar. */

export const SESSION_COOKIE = "session";
/** Duración de la sesión (segundos). Coincide con la cookie y con el JWT. */
export const SESSION_SECONDS = 60 * 60;

const MIN_SECRET_LENGTH = 32;

/**
 * Devuelve JWT_SECRET o lanza error si falta o es demasiado corto.
 * Se invoca al arrancar el servidor para fallar antes de aceptar tráfico.
 */
export function getJwtSecret() {
  const secret = process.env.JWT_SECRET ?? "";
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET must be configured with at least ${MIN_SECRET_LENGTH} characters`);
  }
  return secret;
}

/**
 * true cuando el servidor está detrás de un proxy inverso de confianza que
 * termina TLS y envía X-Forwarded-For / X-Forwarded-Proto.
 * Sin esta variable esas cabeceras se ignoran.
 */
export const TRUST_PROXY = process.env.TRUST_PROXY === "true";
