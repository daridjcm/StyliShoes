import { useEffect, useState } from 'react';
import {
  cancelPurchase,
  completePurchase,
  describeError,
  downloadInvoice,
  getPurchaseById,
  getPurchases,
} from '../services/api.js';

const statusIcons = {
  pending: 'fa-clock',
  accepted: 'fa-circle-check',
  completed: 'fa-check-double',
  cancelled: 'fa-circle-xmark',
  declined: 'fa-circle-xmark',
};

const statusNotes = {
  accepted: 'Your order was accepted.',
  declined: 'Your order was declined.',
  cancelled: 'You cancelled this order.',
};

export default function PurchaseHistory({ user }) {
  const [purchases, setPurchases] = useState(null);
  const [invoice, setInvoice] = useState(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [completingPurchaseId, setCompletingPurchaseId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getPurchases().then(setPurchases).catch((err) => setError(describeError(err)));
  }, [user.id]);

  async function showInvoice(id) {
    setLoadingInvoice(true);
    setError('');
    try {
      setInvoice(await getPurchaseById(id));
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoadingInvoice(false);
    }
  }

  async function downloadSelectedInvoice() {
    try {
      await downloadInvoice(invoice.id_purchase);
    } catch (err) {
      setError(describeError(err));
    }
  }

  async function handleCancel(id) {
    if (!confirm('Cancel this pending purchase?')) return;
    try {
      await cancelPurchase(id);
      setPurchases((current) => current.map((purchase) =>
        purchase.id_purchase === id ? { ...purchase, status: 'cancelled' } : purchase,
      ));
    } catch (err) {
      setError(describeError(err));
    }
  }

  async function handleComplete(id) {
    setCompletingPurchaseId(id);
    setError('');
    try {
      const result = await completePurchase(id);
      const updatedStatus = result.purchase?.status ?? result.status ?? 'completed';
      setPurchases((current) => current.map((purchase) =>
        purchase.id_purchase === id ? { ...purchase, status: updatedStatus } : purchase,
      ));
    } catch (err) {
      setError(describeError(err));
    } finally {
      setCompletingPurchaseId(null);
    }
  }

  return (
    <>
      <h1>Welcome {user.username} (Customer)</h1>
      {error && <p className="form-hint form-message--error" role="alert">{error}</p>}
      {purchases && (
        <div className="table-responsive">
          <table>
            <thead>
              <tr><th>ID Purchase</th><th>ID Customer</th><th>Customer</th><th>Date</th><th>Items / sizes</th><th>Total</th><th>Status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {purchases.length ? purchases.map((purchase) => (
                <tr key={purchase.id_purchase} className={`status-row--${purchase.status}`}>
                  <td><strong>#{purchase.id_purchase}</strong></td>
                  <td>{purchase.id_customer}</td>
                  <td>{purchase.customer}</td>
                  <td>{new Date(purchase.date).toLocaleDateString()}</td>
                  <td>{purchase.items.map((item) => (
                    <div key={item.id_detail}>
                      {item.product_name} · {item.size === null ? 'Size not recorded' : `Size ${item.size}`} × {item.quantity}
                    </div>
                  ))}</td>
                  <td><strong>${purchase.total.toFixed(2)}</strong></td>
                  <td>
                    <span className={`status-badge status-badge--${purchase.status}`}>
                      <i className={`fa-solid ${statusIcons[purchase.status] ?? 'fa-circle-info'}`} aria-hidden="true" />
                      {purchase.status}
                    </span>
                    {statusNotes[purchase.status] && (
                      <span className={`status-note ${purchase.status === 'accepted' ? 'status-note--success' : 'status-note--error'}`}>
                        {statusNotes[purchase.status]}
                      </span>
                    )}
                  </td>
                  <td>
                    <div className="table-actions">
                      <button type="button" className="btn btn-quiet btn-compact" onClick={() => showInvoice(purchase.id_purchase)}>
                        <i className="fa-solid fa-file-lines" aria-hidden="true" /> View invoice
                      </button>
                      {purchase.status === 'pending' && (
                        <button type="button" className="btn btn-danger btn-compact" onClick={() => handleCancel(purchase.id_purchase)}>
                          <i className="fa-solid fa-xmark" aria-hidden="true" /> Cancel order
                        </button>
                      )}
                      {purchase.status === 'accepted' && (
                        <button
                          type="button"
                          className="btn btn-compact"
                          disabled={completingPurchaseId === purchase.id_purchase}
                          onClick={() => handleComplete(purchase.id_purchase)}
                        >
                          {completingPurchaseId === purchase.id_purchase ? 'Processing...' : 'Pedido recibido'}
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="8" className="cart-empty">
                    <i className="fa-solid fa-receipt" aria-hidden="true" /> No purchases recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      {loadingInvoice && <p className="form-hint" role="status">Loading invoice details...</p>}
      {invoice && (
        <section>
          <h2>Invoice #{invoice.id_purchase}</h2>
          <p>{new Date(invoice.date).toLocaleDateString()} · {invoice.customer}</p>
          <div className="table-responsive">
            <table>
              <thead>
                <tr><th>Product Name</th><th>Size</th><th>Quantity</th><th>Unit Price</th><th>Subtotal</th></tr>
              </thead>
              <tbody>
                {invoice.items.length ? invoice.items.map((item) => (
                  <tr key={item.id_detail}>
                    <td>{item.product_name}</td>
                    <td>{item.size ?? '—'}</td>
                    <td>{item.quantity}</td>
                    <td>${item.unit_price.toFixed(2)}</td>
                    <td>${item.subtotal.toFixed(2)}</td>
                  </tr>
                )) : <tr><td colSpan="5" className="cart-empty">No item details for this invoice.</td></tr>}
              </tbody>
              <tfoot><tr><th colSpan="4">Total</th><th>${invoice.total.toFixed(2)}</th></tr></tfoot>
            </table>
          </div>
          <button type="button" onClick={downloadSelectedInvoice}>
            <i className="fa-solid fa-download" aria-hidden="true" /> Download invoice PDF
          </button>
        </section>
      )}
    </>
  );
}
