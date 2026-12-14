-- Migrates product sizes to per-size inventory. Existing inventory starts at zero.
-- Apply once: mariadb stylishoes < database/migrations/20261214_product_sizes.sql

CREATE TABLE IF NOT EXISTS `product_sizes` (
  `id_product` int(11) NOT NULL,
  `size` varchar(255) NOT NULL,
  `stock` int(11) unsigned NOT NULL DEFAULT 0,
  PRIMARY KEY (`id_product`, `size`),
  CONSTRAINT `chk_product_sizes_stock` CHECK (`stock` >= 0),
  CONSTRAINT `fk_product_sizes_product` FOREIGN KEY (`id_product`) REFERENCES `products` (`id`) ON DELETE CASCADE
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_uca1400_ai_ci;

ALTER TABLE `purchase_details` ADD COLUMN IF NOT EXISTS `size` varchar(255) DEFAULT NULL;

INSERT IGNORE INTO `product_sizes` (`id_product`, `size`, `stock`)
SELECT p.`id`,
       TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(p.`size`, ',', seq.`n`), ',', -1)),
       0
FROM `products` p
JOIN (
  SELECT ones.`n` + tens.`n` * 10 + hundreds.`n` * 100 + 1 AS `n`
  FROM (
    SELECT 0 AS `n` UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
    UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9
  ) ones
  CROSS JOIN (
    SELECT 0 AS `n` UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
    UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9
  ) tens
  CROSS JOIN (
    SELECT 0 AS `n` UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4
    UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9
  ) hundreds
) seq
  ON seq.`n` <= 1 + LENGTH(p.`size`) - LENGTH(REPLACE(p.`size`, ',', ''))
WHERE p.`size` IS NOT NULL
  AND p.`size` <> ''
  AND TRIM(SUBSTRING_INDEX(SUBSTRING_INDEX(p.`size`, ',', seq.`n`), ',', -1)) REGEXP '^[0-9]+$';

ALTER TABLE `products`
  DROP COLUMN IF EXISTS `size`,
  DROP COLUMN IF EXISTS `stock`;
