-- Adds storage for public contact form submissions.
-- Apply once: mariadb stylishoes < database/migrations/20261214_contact_messages.sql

CREATE TABLE IF NOT EXISTS `contact_messages` (
  `id` bigint(20) NOT NULL AUTO_INCREMENT,
  `fullname` varchar(150) NOT NULL,
  `country` char(2) NOT NULL,
  `email` varchar(254) NOT NULL,
  `message` text NOT NULL,
  `ip` varchar(45) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_contact_messages_created_at` (`created_at`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_uca1400_ai_ci;
