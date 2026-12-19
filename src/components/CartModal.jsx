import { useEffect } from 'react';

export default function CartModal({
  open,
  items,
  total,
  onClose,
  onRemove,
  onSizeChange,
  onQuantityChange,
  onCheckout,
  onInvoice,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const closeOnEscape = (event) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [open, onClose]);

  return (
    <div
      id="cart-modal"
      className={`modal-overlay${open ? ' active' : ''}`}
      aria-hidden={!open}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-modal-title"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="modal-dialog">
        <div className="modal-header">
          <h2 id="cart-modal-title">Your Cart</h2>
          <button type="button" id="cart-close-btn" className="modal-close" aria-label="Close cart" onClick={onClose}>
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        </div>
        <div className="modal-body">
          <ul id="cart-items" className="cart-list">
            {items.length ? items.map(({ key, product, size, quantity }) => (
              <li className="cart-item" key={key}>
                <img src={product.image_url || undefined} alt={product.name} loading="lazy" />
                <div className="cart-item-info">
                  <h4>{product.name}</h4>
                  <span>${Number(product.price).toFixed(2)} each</span>
                  <label>
                    Size
                    <select value={size ?? ''} onChange={(event) => onSizeChange(key, event.target.value)}>
                      <option value="">Choose a size</option>
                      {(product.sizes ?? []).map((item) => (
                        <option key={item.size} value={item.size} disabled={item.stock === 0}>
                          {item.size}{item.stock === 0 ? ' (out of stock)' : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Quantity
                    <input
                      type="number"
                      min="1"
                      max="100"
                      value={quantity}
                      onChange={(event) => onQuantityChange(key, event.target.value)}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  className="cart-item-remove"
                  aria-label={`Remove ${product.name} from cart`}
                  onClick={() => onRemove(key)}
                >
                  Remove
                </button>
              </li>
            )) : (
              <li className="cart-empty" role="status">
                <i className="fa-solid fa-cart-shopping" aria-hidden="true" />
                <p>Your cart is empty.</p>
              </li>
            )}
          </ul>
        </div>
        <div className="modal-footer">
          <button type="button" id="checkout-btn" className="btn" onClick={onCheckout}>
            <i className="fa-solid fa-credit-card" aria-hidden="true" /> Buy
          </button>
          <button type="button" id="invoice-btn" className="btn btn-quiet" onClick={onInvoice}>
            Download Invoice <i className="fa-solid fa-download" aria-hidden="true" />
          </button>
          <p>Total: $<span id="cart-total-price">{total.toFixed(2)}</span></p>
        </div>
      </div>
    </div>
  );
}
