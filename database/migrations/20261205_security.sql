-- Migración de seguridad para bases de datos creadas antes de este cambio.
-- Aplicar una sola vez: mariadb stylishoes < database/migrations/20261205_security.sql
-- Añade la versión de sesión (cierre de sesión y revocación de admin, SEC-05)
-- y la tabla de auditoría (SEC-11).

ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `token_version` int(11) NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS `audit_log` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) DEFAULT NULL,
  `action` varchar(50) NOT NULL,
  `entity` varchar(50) NOT NULL,
  `entity_id` int(11) DEFAULT NULL,
  `ip` varchar(45) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_audit_user` (`user_id`),
  CONSTRAINT `fk_audit_users` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_uca1400_ai_ci;
