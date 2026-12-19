import { HttpError, getRequestContext, json, readJson } from "../lib/http.js";
import { requireUser } from "../lib/auth.js";
import { SESSION_COOKIE, SESSION_SECONDS } from "../lib/config.js";
import { hitLimit } from "../lib/rate-limit.js";
import { isWeakPassword } from "../lib/password-policy.js";
import * as authService from "../services/auth.service.js";

const REQUIRED_REGISTER_FIELDS = ["name", "lastname", "username", "email", "password"];
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Límites de intentos (SEC-02). Ventana de 15 minutos.
const WINDOW_MS = 15 * 60 * 1000;
const LOGIN_IP_LIMIT = { max: 30, windowMs: WINDOW_MS };
const LOGIN_EMAIL_LIMIT = { max: 8, windowMs: WINDOW_MS };
const REGISTER_IP_LIMIT = { max: 10, windowMs: WINDOW_MS };

const GENERIC_REGISTER_MESSAGE =
  "If the data is valid, the account has been registered. Please log in to continue.";

const normalizeEmail = (email) => email.trim().toLowerCase();

function enforceLimit(key, options) {
  const retryAfter = hitLimit(key, options);
  if (retryAfter) {
    throw new HttpError(429, "Too many attempts. Try again later.", { "Retry-After": String(retryAfter) });
  }
}

/** Cookie HttpOnly: JavaScript no puede leer el token ni enviarlo a terceros. */
function sessionCookie(value, { secure, maxAge }) {
  return [
    `${SESSION_COOKIE}=${value}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAge}`,
    ...(secure ? ["Secure"] : []),
  ].join("; ");
}

export async function registerUser(req) {
  const { ip } = getRequestContext(req);
  enforceLimit(`register:ip:${ip}`, REGISTER_IP_LIMIT);

  const body = await readJson(req);
  if (!body || typeof body !== "object" || Array.isArray(body) || REQUIRED_REGISTER_FIELDS.some((field) => typeof body[field] !== "string" || !body[field].trim())) {
    throw new HttpError(400, "name, lastname, username, email and password are required.");
  }
  if (Object.keys(body).some((field) => !REQUIRED_REGISTER_FIELDS.includes(field))) {
    throw new HttpError(400, "Unknown registration fields");
  }

  const data = {
    name: body.name.trim(),
    lastname: body.lastname.trim(),
    username: body.username.trim(),
    email: normalizeEmail(body.email),
    password: body.password,
  };
  if (
    data.name.length > 100 ||
    data.lastname.length > 100 ||
    data.username.length > 100 ||
    data.email.length > 150 ||
    !EMAIL_FORMAT.test(data.email) ||
    data.password.length < 8 ||
    data.password.length > 128
  ) {
    throw new HttpError(400, "Invalid registration data");
  }
  if (isWeakPassword(data.password, data)) {
    throw new HttpError(400, "The password is too common or contains personal information. Please choose another.");
  }

  try {
    await authService.register(data);
  } catch (error) {
    // Respuesta idéntica exista o no la cuenta: no se revela si el correo está registrado (SEC-04).
    if (error.code !== "ER_DUP_ENTRY") throw error;
  }
  return json({ message: GENERIC_REGISTER_MESSAGE }, 202);
}

export async function loginUser(req) {
  const { ip, secure } = getRequestContext(req);
  const body = await readJson(req);
  if (body && typeof body === "object" && !Array.isArray(body) &&
      Object.keys(body).some((field) => !["email", "password"].includes(field))) {
    throw new HttpError(400, "Unknown login fields");
  }
  if (
    typeof body?.email !== "string" ||
    typeof body?.password !== "string" ||
    !body.email.trim() ||
    !body.password ||
    body.email.length > 150 ||
    body.password.length > 128
  ) {
    throw new HttpError(400, "The email and password are required in a valid JSON format.");
  }

  const email = normalizeEmail(body.email);
  enforceLimit(`login:ip:${ip}`, LOGIN_IP_LIMIT);
  enforceLimit(`login:email:${email}`, LOGIN_EMAIL_LIMIT);

  const user = await authService.authenticate(email, body.password);
  if (!user) throw new HttpError(401, "Invalid credentials");

  const token = authService.issueSessionToken(user);
  return json({ message: "User authenticated" }, 200, {
    "Set-Cookie": sessionCookie(token, { secure, maxAge: SESSION_SECONDS }),
  });
}

export async function logoutUser(req) {
  const { secure } = getRequestContext(req);
  try {
    const user = await requireUser(req);
    await authService.logout(user.id);
  } catch {
    // Una sesión ya vencida también se cierra: solo se borra la cookie.
  }
  return json({ message: "Session closed" }, 200, {
    "Set-Cookie": sessionCookie("", { secure, maxAge: 0 }),
  });
}

export async function currentUser(req) {
  return json({ user: await requireUser(req) });
}
