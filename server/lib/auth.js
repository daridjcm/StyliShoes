import jwt from "jsonwebtoken";
import { HttpError } from "./http.js";

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET must be configured");
  return secret;
}

export function requireUser(req) {
  const authorization = req.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new HttpError(401, "Authentication required");

  const secret = getSecret();
  try {
    const payload = jwt.verify(match[1], secret);
    if (!payload || typeof payload !== "object" || !Number.isSafeInteger(payload.id)) {
      throw new Error("Invalid token payload");
    }
    return { id: payload.id, isAdmin: payload.type === 1 };
  } catch {
    throw new HttpError(401, "Invalid or expired authentication token");
  }
}

export function requireAdmin(req) {
  const user = requireUser(req);
  if (!user.isAdmin) throw new HttpError(403, "Administrator access required");
  return user;
}
