/** Contraseñas demasiado comunes para aceptarlas aunque cumplan la longitud. */
const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "12345678", "123456789", "11111111",
  "qwerty123", "qwertyuiop", "abc12345", "iloveyou", "letmein1", "admin1234",
  "contrasena", "contraseña", "bienvenido", "bienvenida1", "stylishoes", "stylishoes1",
]);

/**
 * true si la contraseña es comun, repite un solo caracter o contiene
 * datos del propio usuario (nombre, apellido, usuario o parte local del correo).
 */
export function isWeakPassword(password, { username = "", email = "", name = "", lastname = "" }) {
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) return true;
  if (/^(.)\1+$/.test(lower)) return true;

  const personal = [username, email.split("@")[0], name, lastname]
    .map((value) => value.toLowerCase())
    .filter((value) => value.length >= 3);
  return personal.some((value) => lower.includes(value));
}
