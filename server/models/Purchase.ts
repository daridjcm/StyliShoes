export type PurchaseStatus = "pending" | "accepted" | "declined" | "cancelled" | "completed";

export interface PurchaseItem {
  id_detail: number;
  id_product: number;
  product_name: string;
  size: string | null;
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface Purchase {
  id_purchase: number;
  id_customer: number;
  customer: string;
  total: number;
  date: Date;
  status: PurchaseStatus;
  items: PurchaseItem[];
}
