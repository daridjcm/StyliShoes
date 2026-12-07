import jwt from "jsonwebtoken";
import { UserRepository } from "../repositories/UserRepo.ts";
import { getJwtSecret, SESSION_SECONDS } from "../lib/config.js";

// Hash ficticio: se verifica cuando el correo no existe para que el tiempo de
// respuesta no revele si una cuenta existe (SEC-04).
const DUMMY_HASH = await Bun.password.hash("timing-equalizer-not-a-real-password");

export async function register({ name, lastname, username, email, password }) {
  await UserRepository.create({
    name,
    lastname,
    username,
    email,
    passwordHash: await Bun.password.hash(password),
  });
}

/** Devuelve el usuario si las credenciales son válidas; si no, null. */
export async function authenticate(email, password) {
  const user = await UserRepository.findByEmail(email);
  const valid = await Bun.password.verify(password, user ? user.password : DUMMY_HASH);
  return user && valid ? user : null;
}

/** JWT firmado con HS256 que identifica al usuario y la versión de su sesión. */
export function issueSessionToken(user) {
  return jwt.sign({ id: user.id, v: Number(user.token_version) }, getJwtSecret(), {
    algorithm: "HS256",
    expiresIn: SESSION_SECONDS,
  });
}

/** Invalida todas las sesiones emitidas hasta ahora para este usuario. */
export async function logout(userId) {
  await UserRepository.bumpTokenVersion(userId);
}
