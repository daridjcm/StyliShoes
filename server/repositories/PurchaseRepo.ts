import { query, run, withTransaction } from "../database";
import type { Purchase, PurchaseItem, PurchaseStatus } from "../models/Purchase";

export interface PurchaseLineInput {
  id_product: number;
  quantity: number;
}

export class InvalidPurchaseError extends Error {}

type PurchaseRow = {
  id_purchase: number;
  id_customer: number;
  total: number | string;
  date: Date | string;
  status: PurchaseStatus;
  customer: string | null;
};

type PurchaseItemRow = {
  id_detail: number;
  id_product: number;
  product_name: string;
  quantity: number | string;
  unit_price: number | string;
  subtotal: number | string;
};

type ProductPriceRow = {
  id: number;
  price: number | string;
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

async function listItems(idPurchase: number): Promise<PurchaseItem[]> {
  const rows = await query<PurchaseItemRow>(
    `SELECT d.id_detail, d.id_product, p.name AS product_name, d.quantity,
            d.unit_price, d.quantity * d.unit_price AS subtotal
     FROM purchase_details d
     JOIN products p ON p.id = d.id_product
     WHERE d.id_purchase = ?
     ORDER BY d.id_detail`,
    [idPurchase],
  );
  return rows.map((row) => ({
    id_detail: Number(row.id_detail),
    id_product: Number(row.id_product),
    product_name: row.product_name,
    quantity: Number(row.quantity),
    unit_price: Number(row.unit_price),
    subtotal: Number(row.subtotal),
  }));
}

export const PurchaseRepository = {
  async createWithItems(idCustomer: number, items: PurchaseLineInput[]): Promise<number> {
    return withTransaction(async (connection) => {
      const quantities = new Map<number, number>();
      for (const item of items) {
        quantities.set(item.id_product, (quantities.get(item.id_product) ?? 0) + item.quantity);
      }

      const productIds = [...quantities.keys()];
      const placeholders = productIds.map(() => "?").join(", ");
      // Bloquea los productos mientras se congela su precio en la factura.
      const products = await query<ProductPriceRow>(
        `SELECT id, price FROM products WHERE id IN (${placeholders}) FOR UPDATE`,
        productIds,
        connection,
      );
      const productsById = new Map(products.map((product) => [Number(product.id), product]));
      let totalCents = 0;
      const purchaseItems = [...quantities].map(([idProduct, quantity]) => {
        const product = productsById.get(idProduct);
        if (!product) throw new InvalidPurchaseError("Order contains an unknown product");
        const unitPriceCents = priceToCents(product.price);
        if (unitPriceCents <= 0) throw new InvalidPurchaseError("A product has an invalid price");
        totalCents += unitPriceCents * quantity;
        return { idProduct, quantity, unitPriceCents };
      });

      if (totalCents > MAX_DECIMAL_CENTS) {
        throw new InvalidPurchaseError("The order total exceeds the supported limit");
      }

      const purchase = await run(
        "INSERT INTO purchases (id_customer, total, status) VALUES (?, ?, 'pendiente')",
        [idCustomer, (totalCents / 100).toFixed(2)],
        connection,
      );

      for (const item of purchaseItems) {
        await run(
          "INSERT INTO purchase_details (id_purchase, id_product, quantity, unit_price) VALUES (?, ?, ?, ?)",
          [purchase.insertId, item.idProduct, item.quantity, (item.unitPriceCents / 100).toFixed(2)],
          connection,
        );
      }
      return purchase.insertId;
    });
  },

  async listByCustomer(idCustomer: number): Promise<Purchase[]> {
    const rows = await query<PurchaseRow>(`${SELECT} WHERE p.id_customer = ? ORDER BY p.date DESC`, [idCustomer]);
    return rows.map(toPurchase);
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
    const rows = await query<PurchaseRow>(`${SELECT} WHERE p.status = 'pendiente' ORDER BY p.date ASC`);
    return rows.map(toPurchase);
  },

  async updatePendingStatus(
    idPurchase: number,
    idCustomer: number | null,
    status: PurchaseStatus,
  ): Promise<boolean> {
    const customerFilter = idCustomer === null ? "" : " AND id_customer = ?";
    const params = idCustomer === null
      ? [status, idPurchase]
      : [status, idPurchase, idCustomer];
    const result = await run(
      `UPDATE purchases SET status = ? WHERE id_purchase = ?${customerFilter} AND status = 'pendiente'`,
      params,
    );
    return result.affectedRows > 0;
  },

  async findStatusById(idPurchase: number): Promise<Pick<Purchase, "id_customer" | "status"> | null> {
    const rows = await query<{ id_customer: number; status: PurchaseStatus }>(
      "SELECT id_customer, status FROM purchases WHERE id_purchase = ?",
      [idPurchase],
    );
    return rows[0] ?? null;
  },
};
