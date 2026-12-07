import { run } from "../database";

export interface AuditEntry {
  userId: number | null;
  action: string;
  entity: string;
  entityId: number | null;
  ip: string;
}

export const AuditRepository = {
  async insert(entry: AuditEntry): Promise<void> {
    await run(
      "INSERT INTO audit_log (user_id, action, entity, entity_id, ip) VALUES (?, ?, ?, ?, ?)",
      [entry.userId, entry.action, entry.entity, entry.entityId, entry.ip.slice(0, 45)],
    );
  },
};
