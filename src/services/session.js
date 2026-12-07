import { fetchCurrentUser } from './api.js';

/**
 * La sesión vive en una cookie HttpOnly que el navegador envía sola.
 * JavaScript no tiene acceso al token: aquí solo se consulta quién está logueado.
 */
export async function getUser() {
  try {
    return await fetchCurrentUser();
  } catch {
    return null;
  }
}
