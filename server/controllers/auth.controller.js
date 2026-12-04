import { HttpError, json, readJson } from "../lib/http.js";
import * as authService from "../services/auth.service.js";

const REQUIRED_REGISTER_FIELDS = ["name", "lastname", "username", "email", "password"];
const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function registerUser(req) {
  const body = await readJson(req);
  if (!body || typeof body !== "object" || REQUIRED_REGISTER_FIELDS.some((field) => typeof body[field] !== "string" || !body[field].trim())) {
    throw new HttpError(400, "name, lastname, username, email and password are required.");
  }
  if (
    body.name.length > 100 ||
    body.lastname.length > 100 ||
    body.username.length > 100 ||
    body.email.length > 150 ||
    !EMAIL_FORMAT.test(body.email) ||
    body.password.length < 8 ||
    body.password.length > 128
  ) {
    throw new HttpError(400, "Invalid registration data");
  }

  try {
    await authService.register(body);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") throw new HttpError(409, "The user already exists.");
    throw error;
  }
  return json({ message: "User registered successfully" }, 201);
}

export async function loginUser(req) {
  const body = await readJson(req);
  if (
    typeof body?.email !== "string" ||
    typeof body?.password !== "string" ||
    !body.email ||
    !body.password ||
    body.email.length > 150 ||
    body.password.length > 128
  ) {
    throw new HttpError(400, "The email and password are required in a valid JSON format.");
  }

  const token = await authService.login(body.email, body.password);
  if (!token) throw new HttpError(401, "Invalid credentials");

  return json({ message: "User authenticated", token });
}
