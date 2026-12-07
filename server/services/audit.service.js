import { AuditRepository } from "../repositories/AuditRepo.ts";

/**
 * Registra una acción de administrador. Un fallo al auditar no revierte la
 * operación ya realizada, pero queda registrado en la consola del servidor.
 */
export async function recordAudit(entry) {
  try {
    await AuditRepository.insert(entry);
  } catch (error) {
    console.error("Audit log write failed:", error);
  }
}
