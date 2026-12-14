import { query, run, withTransaction } from "../database";
import type { Product, ProductInput, ProductSize, ProductSizeInput } from "../models/Product";

type ProductRow = {
  id: number;
  category: string | null;
  name: string;
  description: string;
  price: number | string;
  size: string | null;
  stock: number | string | null;
  image_url: string | null;
};

const SELECT = `
  SELECT p.id, c.name AS category, p.name, p.description, p.price,
         ps.size, ps.stock, p.image_url
  FROM products p
  LEFT JOIN categories c ON c.id_category = p.id_category
  LEFT JOIN product_sizes ps ON ps.id_product = p.id
  ORDER BY p.id, ps.size
`;

function groupProducts(rows: ProductRow[]): Product[] {
  const products = new Map<number, Product>();
  for (const row of rows) {
    const id = Number(row.id);
    let product = products.get(id);
    if (!product) {
      product = {
        id,
        category: row.category ?? "",
        name: row.name,
        description: row.description,
        price: Number(row.price),
        sizes: [],
        image_url: row.image_url ?? "",
      };
      products.set(id, product);
    }
    if (row.size !== null) {
      product.sizes.push({ size: row.size, stock: Number(row.stock ?? 0) });
    }
  }
  return [...products.values()];
}

async function categoryId(name: string, connection?: Parameters<typeof query>[2]): Promise<number> {
  const rows = await query<{ id_category: number }>(
    "SELECT id_category FROM categories WHERE name = ? LIMIT 1",
    [name],
    connection,
  );
  if (!rows.length) throw new Error(`Unknown product category: ${name}`);
  return Number(rows[0].id_category);
}

async function saveSizes(idProduct: number, sizes: ProductSizeInput[], connection: Parameters<typeof query>[2]) {
  if (sizes.length) {
    const placeholders = sizes.map(() => "?").join(", ");
    await run(
      `DELETE FROM product_sizes WHERE id_product = ? AND size NOT IN (${placeholders})`,
      [idProduct, ...sizes.map(({ size }) => size)],
      connection,
    );
  } else {
    await run("DELETE FROM product_sizes WHERE id_product = ?", [idProduct], connection);
  }

  for (const { size, stock } of sizes) {
    if (stock === undefined) {
      await run(
        "INSERT IGNORE INTO product_sizes (id_product, size) VALUES (?, ?)",
        [idProduct, size],
        connection,
      );
    } else {
      await run(
        `INSERT INTO product_sizes (id_product, size, stock) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE stock = VALUES(stock)`,
        [idProduct, size, stock],
        connection,
      );
    }
  }
}

export const ProductRepository = {
  async list(): Promise<Product[]> {
    return groupProducts(await query<ProductRow>(SELECT));
  },

  async findById(id: number | string): Promise<Product | null> {
    const rows = await query<ProductRow>(
      `${SELECT.replace("ORDER BY p.id, ps.size", "WHERE p.id = ? ORDER BY p.id, ps.size")}`,
      [Number(id)],
    );
    return groupProducts(rows)[0] ?? null;
  },

  async create(data: ProductInput): Promise<number> {
    return withTransaction(async (connection) => {
      const result = await run(
        `INSERT INTO products (id_category, name, description, price, image_url)
         VALUES (?, ?, ?, ?, ?)`,
        [
          await categoryId(data.category ?? "", connection),
          data.name ?? "",
          data.description ?? "",
          Number(data.price ?? 0),
          data.image_url ?? null,
        ],
        connection,
      );
      await saveSizes(result.insertId, data.sizes ?? [], connection);
      return result.insertId;
    });
  },

  /** Actualiza solo los campos recibidos; el resto conserva su valor actual. */
  async update(id: number | string, data: ProductInput): Promise<boolean> {
    return withTransaction(async (connection) => {
      const rows = await query<{
        id_category: number;
        name: string;
        description: string;
        price: number | string;
        image_url: string | null;
      }>(
        "SELECT id_category, name, description, price, image_url FROM products WHERE id = ? FOR UPDATE",
        [Number(id)],
        connection,
      );
      const current = rows[0];
      if (!current) return false;

      await run(
        `UPDATE products
         SET id_category = ?, name = ?, description = ?, price = ?, image_url = ?
         WHERE id = ?`,
        [
          data.category == null ? Number(current.id_category) : await categoryId(data.category, connection),
          data.name ?? current.name,
          data.description ?? current.description,
          Number(data.price ?? current.price),
          data.image_url ?? current.image_url,
          Number(id),
        ],
        connection,
      );
      if (data.sizes !== undefined && data.sizes !== null) {
        await saveSizes(Number(id), data.sizes, connection);
      }
      return true;
    });
  },

  async setImage(id: number | string, imageUrl: string): Promise<void> {
    await run("UPDATE products SET image_url = ? WHERE id = ?", [imageUrl, Number(id)]);
  },

  async delete(id: number | string): Promise<boolean> {
    const result = await run("DELETE FROM products WHERE id = ?", [Number(id)]);
    return result.affectedRows > 0;
  },
};
