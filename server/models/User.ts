export interface User {
  id: number;
  username: string | null;
  email: string;
  password: string;
  /** 1 = administrador, 0 = cliente */
  admin: number;
  /** Se incrementa al cerrar sesión; invalida los tokens emitidos antes. */
  token_version: number;
}

export type NewUser = {
  name: string;
  lastname: string;
  username: string;
  email: string;
  passwordHash: string;
};

export interface SessionUser {
  id: number;
  username: string | null;
  email: string;
  admin: number;
  token_version: number;
}
