import { query, run } from "../database";
import type { NewUser, SessionUser, User } from "../models/User";

export const UserRepository = {
  async create(user: NewUser): Promise<void> {
    await run(
      "INSERT INTO users (name, lastname, username, email, password) VALUES (?, ?, ?, ?, ?)",
      [user.name, user.lastname, user.username, user.email, user.passwordHash],
    );
  },

  async findByEmail(email: string): Promise<User | null> {
    const rows = await query<User>(
      "SELECT id, username, email, password, admin, token_version FROM users WHERE email = ?",
      [email],
    );
    return rows[0] ?? null;
  },

  async findById(id: number): Promise<SessionUser | null> {
    const rows = await query<SessionUser>(
      "SELECT id, username, email, admin, token_version FROM users WHERE id = ?",
      [id],
    );
    return rows[0] ?? null;
  },

  async bumpTokenVersion(id: number): Promise<void> {
    await run("UPDATE users SET token_version = token_version + 1 WHERE id = ?", [id]);
  },
};
