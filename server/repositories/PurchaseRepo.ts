import type { PoolConnection } from "mysql2/promise";
import { query, run, withTransaction } from "../database";
import type { Purchase, PurchaseItem, PurchaseStatus } from "../models/Purchase";

export interface PurchaseLineInput {
  id_product: number;
  size: string;
  quantity: number;
}

export class InvalidPurchaseError extends Error {}
export class InsufficientStockError extends Error {}

export type CompletePurchaseResult =
  | { ok: true; purchase: Purchase }
  | { ok: false; reason: "not_found" | "forbidden" | "invalid_status" };

type PurchaseRow = {
  id_purchase: number;
  id_customer: number;
  total: number | string;
  date: Date | string;
  status: PurchaseStatus;
  customer: string | null;
};

type PurchaseItemRow = {
  id_purchase: number;
  id_detail: number;
  id_product: number;
  product_name: string;
  size: string | null;
  quantity: number | string;
  unit_price: number | string;
  subtotal: number | string;
};

type ProductSizeRow = {
  id_product: number;
  size: string;
  price: number | string;
  stock: number | string;
};

const MAX_DECIMAL_CENTS = 9_999_999_999;

const SELECT = `
  SELECT p.id_purchase, p.id_customer, p.total, p.date, p.status,
         COALESCE(NULLIF(CONCAT_WS(' ', NULLIF(u.name, ''), NULLIF(u.lastname, '')), ''), u.username, 'Customer') AS customer
  FROM purchases p
  LEFT JOIN users u ON u.id = p.id_customer
`;

function priceToCents(value: number | string): number {
  const match = /^(\d{1,8})(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!match) throw new InvalidPurchaseError("A product has an invalid price");
  return Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}

const toPurchase = (row: PurchaseRow): Purchase => ({
  id_purchase: Number(row.id_purchase),
  id_customer: Number(row.id_customer),
  customer: row.customer ?? "Customer",
  total: Number(row.total),
  date: new Date(row.date),
  status: row.status,
  items: [],
});

async function listItemsForPurchases(
  idPurchases: number[],
  connection?: PoolConnection,
): Promise<Map<number, PurchaseItem[]>> {
  const itemsByPurchase = new Map<number, PurchaseItem[]>();
  if (!idPurchases.length) return itemsByPurchase;

  const placeholders = idPurchases.map(() => "?").join(", ");
  const rows = await query<PurchaseItemRow>(
    `SELECT d.id_purchase, d.id_detail, d.id_product, p.name AS product_name,
            d.size, d.quantity, d.unit_price, d.quantity * d.unit_price AS subtotal
     FROM purchase_details d
     JOIN products p ON p.id = d.id_product
     WHERE d.id_purchase IN (${placeholders})
     ORDER BY d.id_purchase, d.id_detail`,
    idPurchases,
    connection,
  );
  for (const row of rows) {
    const idPurchase = Number(row.id_purchase);
    const items = itemsByPurchase.get(idPurchase) ?? [];
    items.push({
      id_detail: Number(row.id_detail),
      id_product: Number(row.id_product),
      product_name: row.product_name,
      size: row.size,
      quantity: Number(row.quantity),
      unit_price: Number(row.unit_price),
      subtotal: Number(row.subtotal),
    });
    itemsByPurchase.set(idPurchase, items);
  }
  return itemsByPurchase;
}

async function listItems(idPurchase: number): Promise<PurchaseItem[]> {
  return (await listItemsForPurchases([idPurchase])).get(idPurchase) ?? [];
}

async function completePurchaseForCustomer(
  idPurchase: number,
  idCustomer: number,
): Promise<CompletePurchaseResult> {
  return withTransaction(async (connection) => {
    const rows = await query<{ id_customer: number; status: PurchaseStatus }>(
      "SELECT id_customer, status FROM purchases WHERE id_purchase = ? FOR UPDATE",
      [idPurchase],
      connection,
    );
    const purchase = rows[0];
    if (!purchase) return { ok: false, reason: "not_found" };
    if (Number(purchase.id_customer) !== idCustomer) return { ok: false, reason: "forbidden" };
    if (purchase.status !== "accepted") return { ok: false, reason: "invalid_status" };

    const result = await run(
      `UPDATE purchases SET status = 'completed'
       WHERE id_purchase = ? AND id_customer = ? AND status = 'accepted'`,
      [idPurchase, idCustomer],
      connection,
    );
    if (result.affectedRows !== 1) return { ok: false, reason: "invalid_status" };

    const updatedRows = await query<PurchaseRow>(
      `${SELECT} WHERE p.id_purchase = ? AND p.id_customer = ?`,
      [idPurchase, idCustomer],
      connection,
    );
    const updated = toPurchase(updatedRows[0]);
    updated.items = (await listItemsForPurchases([idPurchase], connection)).get(idPurchase) ?? [];
    return { ok: true, purchase: updated };
  });
}

export const PurchaseRepository = {
  async createWithItems(idCustomer: number, items: PurchaseLineInput[]): Promise<number> {
    return withTransaction(async (connection) => {
      const quantities = new Map<string, PurchaseLineInput>();
      for (const item of items) {
        const key = JSON.stringify([item.id_product, item.size]);
        const current = quantities.get(key);
        quantities.set(key, {
          ...item,
          quantity: (current?.quantity ?? 0) + item.quantity,
        });
      }

      const purchaseItems = [...quantities.values()].sort((a, b) =>
        a.id_product - b.id_product || a.size.localeCompare(b.size));
      const lockConditions = purchaseItems.map(() => "(ps.id_product = ? AND ps.size = ?)").join(" OR ");
      const lockParams = purchaseItems.flatMap(({ id_product, size }) => [id_product, size]);
      const sizes = await query<ProductSizeRow>(
        `SELECT ps.id_product, ps.size, ps.stock, p.price
         FROM product_sizes ps
         JOIN products p ON p.id = ps.id_product
         WHERE ${lockConditions}
         ORDER BY ps.id_product, ps.size
         FOR UPDATE`,
        lockParams,
        connection,
      );
      const sizesByKey = new Map(sizes.map((row) => [
        JSON.stringify([Number(row.id_product), row.size]),
        row,
      ]));
      let totalCents = 0;
      const pricedItems = purchaseItems.map((item) => {
        const productSize = sizesByKey.get(JSON.stringify([item.id_product, item.size]));
        if (!productSize) throw new InvalidPurchaseError("Order contains an unknown product size");
        if (Number(productSize.stock) < item.quantity) {
          throw new InsufficientStockError("The selected size does not have enough stock");
        }
        const unitPriceCents = priceToCents(productSize.price);
        if (unitPriceCents <= 0) throw new InvalidPurchaseError("A product has an invalid price");
        totalCents += unitPriceCents * item.quantity;
        return { ...item, unitPriceCents };
      });

      if (totalCents > MAX_DECIMAL_CENTS) {
        throw new InvalidPurchaseError("The order total exceeds the supported limit");
      }

      for (const item of pricedItems) {
        const result = await run(
          `UPDATE product_sizes SET stock = stock - ?
           WHERE id_product = ? AND size = ? AND stock >= ?`,
          [item.quantity, item.id_product, item.size, item.quantity],
          connection,
        );
        if (result.affectedRows !== 1) {
          throw new InsufficientStockError("The selected size does not have enough stock");
        }
      }

      const purchase = await run(
        "INSERT INTO purchases (id_customer, total, status) VALUES (?, ?, 'pending')",
        [idCustomer, (totalCents / 100).toFixed(2)],
        connection,
      );

      for (const item of pricedItems) {
        await run(
          `INSERT INTO purchase_details (id_purchase, id_product, size, quantity, unit_price)
           VALUES (?, ?, ?, ?, ?)`,
          [purchase.insertId, item.id_product, item.size, item.quantity, (item.unitPriceCents / 100).toFixed(2)],
          connection,
        );
      }
      return purchase.insertId;
    });
  },

  async listByCustomer(idCustomer: number): Promise<Purchase[]> {
    const rows = await query<PurchaseRow>(`${SELECT} WHERE p.id_customer = ? ORDER BY p.date DESC`, [idCustomer]);
    const purchases = rows.map(toPurchase);
    const itemsByPurchase = await listItemsForPurchases(purchases.map(({ id_purchase }) => id_purchase));
    return purchases.map((purchase) => ({
      ...purchase,
      items: itemsByPurchase.get(purchase.id_purchase) ?? [],
    }));
  },

  async findForCustomer(idPurchase: number, idCustomer: number): Promise<Purchase | null> {
    const rows = await query<PurchaseRow>(
      `${SELECT} WHERE p.id_purchase = ? AND p.id_customer = ?`,
      [idPurchase, idCustomer],
    );
    if (!rows.length) return null;
    const purchase = toPurchase(rows[0]);
    purchase.items = await listItems(idPurchase);
    return purchase;
  },

  async latestIdByCustomer(idCustomer: number): Promise<number | null> {
    const rows = await query<{ id_purchase: number }>(
      "SELECT id_purchase FROM purchases WHERE id_customer = ? ORDER BY date DESC LIMIT 1",
      [idCustomer],
    );
    return rows.length ? Number(rows[0].id_purchase) : null;
  },

  async listPending(): Promise<Purchase[]> {
    const rows = await query<PurchaseRow>(`${SELECT} WHERE p.status = 'pending' ORDER BY p.date ASC`);
    const purchases = rows.map(toPurchase);
    const itemsByPurchase = await listItemsForPurchases(purchases.map(({ id_purchase }) => id_purchase));
    return purchases.map((purchase) => ({
      ...purchase,
      items: itemsByPurchase.get(purchase.id_purchase) ?? [],
    }));
  },

  async updatePendingStatus(
    idPurchase: number,
    idCustomer: number | null,
    status: PurchaseStatus,
  ): Promise<boolean> {
    return withTransaction(async (connection) => {
      const rows = await query<{ id_customer: number; status: PurchaseStatus }>(
        "SELECT id_customer, status FROM purchases WHERE id_purchase = ? FOR UPDATE",
        [idPurchase],
        connection,
      );
      const purchase = rows[0];
      if (
        !purchase ||
        purchase.status !== "pending" ||
        (idCustomer !== null && Number(purchase.id_customer) !== idCustomer)
      ) {
        return false;
      }

      if (status === "cancelled" || status === "declined") {
        const details = await query<{ id_product: number; size: string | null; quantity: number | string }>(
          "SELECT id_product, size, quantity FROM purchase_details WHERE id_purchase = ? FOR UPDATE",
          [idPurchase],
          connection,
        );
        for (const detail of details) {
          if (detail.size === null) continue;
          await run(
            `INSERT INTO product_sizes (id_product, size, stock) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE stock = stock + VALUES(stock)`,
            [detail.id_product, detail.size, Number(detail.quantity)],
            connection,
          );
        }
      }

      const result = await run(
        "UPDATE purchases SET status = ? WHERE id_purchase = ? AND status = 'pending'",
        [status, idPurchase],
        connection,
      );
      return result.affectedRows === 1;
    });
  },

  async findStatusById(idPurchase: number): Promise<Pick<Purchase, "id_customer" | "status"> | null> {
    const rows = await query<{ id_customer: number; status: PurchaseStatus }>(
      "SELECT id_customer, status FROM purchases WHERE id_purchase = ?",
      [idPurchase],
    );
    return rows[0] ?? null;
  },

  completePurchaseForCustomer,
  completePurchase: completePurchaseForCustomer,
};
