import { HttpError, getRequestContext, json, readJson } from "../lib/http.js";
import { hitLimit } from "../lib/rate-limit.js";
import { ContactRepository } from "../repositories/ContactRepo.ts";

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WINDOW_MS = 15 * 60 * 1000;
const CONTACT_IP_LIMIT = { max: 5, windowMs: WINDOW_MS };

export async function createContactMessage(req) {
  const { ip } = getRequestContext(req);
  const retryAfter = hitLimit(`contact:ip:${ip}`, CONTACT_IP_LIMIT);
  if (retryAfter) {
    throw new HttpError(429, "Too many contact submissions. Try again later.", {
      "Retry-After": String(retryAfter),
    });
  }

  const body = await readJson(req, { maxBytes: 64 * 1024 });
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "A valid JSON request body is required");
  }
  if (Object.keys(body).some((key) => !["fullname", "country", "email", "message"].includes(key))) {
    throw new HttpError(400, "Unknown contact fields");
  }

  const fullname = typeof body.fullname === "string" ? body.fullname.trim() : "";
  const country = typeof body.country === "string" ? body.country.trim().toUpperCase() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (fullname.length < 2 || fullname.length > 150) {
    throw new HttpError(400, "Full name must be between 2 and 150 characters");
  }
  if (!/^[A-Z]{2}$/.test(country)) {
    throw new HttpError(400, "A valid two-letter country code is required");
  }
  if (email.length > 254 || !EMAIL_FORMAT.test(email)) {
    throw new HttpError(400, "A valid email address is required");
  }
  if (!message || message.length > 10_000) {
    throw new HttpError(400, "Message must be between 1 and 10000 characters");
  }

  await ContactRepository.create({ fullname, country, email, message, ip });
  return json({ message: "Contact message sent successfully" }, 201);
}
