import { useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'cartItems';

function normalizeEntries(entries) {
  const normalized = new Map();
  for (const entry of entries) {
    const id_product = Number(entry.id_product);
    const quantity = Number(entry.quantity);
    if (!Number.isSafeInteger(id_product) || id_product < 1 || !Number.isSafeInteger(quantity) || quantity < 1) continue;

    const size = typeof entry.size === 'string' && /^\d{1,255}$/.test(entry.size) ? entry.size : null;
    const key = JSON.stringify([id_product, size]);
    const current = normalized.get(key);
    normalized.set(key, {
      id_product,
      size,
      quantity: Math.min(100, (current?.quantity ?? 0) + quantity),
    });
  }
  return [...normalized.values()];
}

function readSavedCart() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(stored)) return [];
    if (stored.every((entry) => typeof entry === 'string' || typeof entry === 'number')) {
      return normalizeEntries(stored.map((id_product) => ({ id_product, size: null, quantity: 1 })));
    }
    return normalizeEntries(stored.filter((entry) => entry && typeof entry === 'object'));
  } catch {
    return [];
  }
}

/** Carrito persistido: producto, talla y cantidad. Convierte también el formato anterior de ids. */
export function useCart(products) {
  const [entries, setEntries] = useState(readSavedCart);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  }, [entries]);

  const byId = useMemo(() => new Map(products.map((product) => [Number(product.id), product])), [products]);
  const items = entries
    .map((entry) => ({
      ...entry,
      key: JSON.stringify([entry.id_product, entry.size]),
      product: byId.get(entry.id_product),
    }))
    .filter((item) => item.product);
  const total = items.reduce((sum, { product, quantity }) => sum + Number(product.price || 0) * quantity, 0);

  return {
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    items,
    total,
    add: (productId, size) => setEntries((current) => normalizeEntries([
      ...current,
      { id_product: productId, size, quantity: 1 },
    ])),
    updateSize: (key, size) => setEntries((current) => normalizeEntries(
      current.map((entry) =>
        JSON.stringify([entry.id_product, entry.size]) === key ? { ...entry, size } : entry,
      ),
    )),
    updateQuantity: (key, quantity) => setEntries((current) => normalizeEntries(
      current.map((entry) =>
        JSON.stringify([entry.id_product, entry.size]) === key
          ? { ...entry, quantity: Math.max(1, Math.min(100, Number(quantity) || 1)) }
          : entry,
      ),
    )),
    remove: (key) => setEntries((current) => current.filter(
      (entry) => JSON.stringify([entry.id_product, entry.size]) !== key,
    )),
    clear: () => setEntries([]),
  };
}
