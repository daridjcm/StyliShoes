CREATE DATABASE IF NOT EXISTS `stylishoes` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_uca1400_ai_ci */;
USE stylishoes;

-- stylishoes.users definition
CREATE TABLE IF NOT EXISTS `users` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `email` varchar(150) NOT NULL,
  `date_creation` timestamp NULL DEFAULT current_timestamp(),
  `name` varchar(100) NOT NULL,
  `lastname` varchar(100) NOT NULL,
  `username` varchar(100) NOT NULL,
  `password` varchar(255) NOT NULL,
  `admin` tinyint(1) NOT NULL DEFAULT 0,
  `token_version` int(11) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  UNIQUE KEY `email` (`email`)
) ENGINE = InnoDB AUTO_INCREMENT = 4 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_uca1400_ai_ci;

-- stylishoes.categories definition
CREATE TABLE IF NOT EXISTS `categories` (
  `id_category` tinyint(4) NOT NULL AUTO_INCREMENT,
  `name` enum('women', 'men') DEFAULT NULL,
  PRIMARY KEY (`id_category`)
) ENGINE = InnoDB AUTO_INCREMENT = 4 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_uca1400_ai_ci;

INSERT INTO `categories` (`name`)
SELECT 'women' WHERE NOT EXISTS (SELECT 1 FROM `categories` WHERE `name` = 'women');
INSERT INTO `categories` (`name`)
SELECT 'men' WHERE NOT EXISTS (SELECT 1 FROM `categories` WHERE `name` = 'men');

-- stylishoes.products definition
-- Corrección: Se cambia 'price' a DECIMAL para evitar errores de redondeo en transacciones
CREATE TABLE IF NOT EXISTS `products` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `id_category` tinyint(4) NOT NULL,
  `name` varchar(255) NOT NULL,
  `description` text DEFAULT NULL,
  `price` decimal(10, 2) NOT NULL,
  `image_url` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_products_categories` FOREIGN KEY (`id_category`) REFERENCES `categories` (`id_category`)
) ENGINE = InnoDB AUTO_INCREMENT = 14 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_uca1400_ai_ci;

-- stylishhoes.product_sizes definition
CREATE TABLE IF NOT EXISTS `product_sizes` (
  `id_product` int(11) NOT NULL,
  `size` varchar(255) NOT NULL,
  `stock` int(11) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY (`id_product`, `size`),
  CONSTRAINT `chk_product_sizes_stock` CHECK (`stock` >= 0),
  CONSTRAINT `fk_product_sizes_product` FOREIGN KEY (`id_product`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_uca1400_ai_ci;

-- stylishoes.purchases definition
CREATE TABLE IF NOT EXISTS`purchases` (
  `id_purchase` int(11) NOT NULL AUTO_INCREMENT,
  `id_customer` int(11) NOT NULL,
  `total` decimal(10, 2) NOT NULL,
  `date` datetime DEFAULT current_timestamp(),
  `status` enum('pending', 'accepted', 'declined', 'cancelled', 'completed') NOT NULL DEFAULT 'pending',
  PRIMARY KEY (`id_purchase`),
  KEY `fk_purchases_users` (`id_customer`),
  CONSTRAINT `fk_purchases_users` FOREIGN KEY (`id_customer`) REFERENCES `users` (`id`)
) ENGINE = InnoDB AUTO_INCREMENT = 6 DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_uca1400_ai_ci;

-- stylishoes.purchase_details definition
CREATE TABLE IF NOT EXISTS `purchase_details` (
  `id_detail` int(11) NOT NULL AUTO_INCREMENT,
  `id_purchase` int(11) NOT NULL,
  `id_product` int(11) NOT NULL,
  `size` varchar(255) DEFAULT NULL,
  `quantity` int(11) NOT NULL,
  `unit_price` decimal(10, 2) NOT NULL, -- Precio congelado al momento de la compra
  PRIMARY KEY (`id_detail`),
  KEY `fk_details_purchases` (`id_purchase`),
  KEY `fk_details_products` (`id_product`),
  CONSTRAINT `chk_details_quantity` CHECK (`quantity` > 0),
  CONSTRAINT `chk_details_unit_price` CHECK (`unit_price` > 0),
  CONSTRAINT `fk_details_purchases` FOREIGN KEY (`id_purchase`) REFERENCES `purchases` (`id_purchase`) ON DELETE CASCADE,
  CONSTRAINT `fk_details_products` FOREIGN KEY (`id_product`) REFERENCES `products` (`id`)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_uca1400_ai_ci;

-- stylishoes.audit_log definition: acciones de administrador (SEC-11)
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

-- stylishoes.contact_messages definition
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
