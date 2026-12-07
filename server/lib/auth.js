import jwt from "jsonwebtoken";
import { HttpError } from "./http.js";
import { getJwtSecret, SESSION_COOKIE } from "./config.js";
import { UserRepository } from "../repositories/UserRepo.ts";

const UNAUTHORIZED = "Invalid or expired authentication token";

/** Lee el token de la cookie de sesión (HttpOnly: JavaScript no puede leerlo). */
export function readSessionToken(req) {
  const cookies = req.headers.get("cookie") ?? "";
  for (const part of cookies.split(";")) {
    const [name, ...value] = part.trim().split("=");
    if (name === SESSION_COOKIE) return value.join("=") || null;
  }
  return null;
}

/**
 * Valida la sesión contra la base de datos en cada petición: el token debe
 * estar firmado, no vencido y su versión debe coincidir con `token_version`.
 * Así un cierre de sesión o la retirada del rol admin surten efecto de inmediato.
 */
export async function requireUser(req) {
  const token = readSessionToken(req);
  if (!token) throw new HttpError(401, "Authentication required");

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret(), { algorithms: ["HS256"] });
  } catch {
    throw new HttpError(401, UNAUTHORIZED);
  }
  if (!Number.isSafeInteger(payload?.id) || !Number.isSafeInteger(payload?.v)) {
    throw new HttpError(401, UNAUTHORIZED);
  }

  const user = await UserRepository.findById(payload.id);
  if (!user || Number(user.token_version) !== payload.v) throw new HttpError(401, UNAUTHORIZED);

  return {
    id: user.id,
    username: user.username,
    email: user.email,
    isAdmin: Number(user.admin) === 1,
  };
}

export async function requireAdmin(req) {
  const user = await requireUser(req);
  if (!user.isAdmin) throw new HttpError(403, "Administrator access required");
  return user;
}
