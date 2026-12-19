import { useEffect, useRef, useState } from 'react';
import { Field } from './FormFields.jsx';
import {
  deleteProduct,
  describeError,
  getPendingPurchases,
  getProducts,
  saveProduct,
  updatePurchaseStatus,
} from '../services/api.js';

const FORM_FIELDS = ['id', 'category', 'name', 'description', 'price'];
const SIZE_FORMAT = /^\d{1,255}$/;
const MAX_STOCK = 4294967295;

export default function AdminDashboard({ user }) {
  const [products, setProducts] = useState([]);
  const [mode, setMode] = useState('CREATE');
  const [loadError, setLoadError] = useState('');
  const [pendingPurchases, setPendingPurchases] = useState([]);
  const [purchaseError, setPurchaseError] = useState('');
  const [updatingPurchaseId, setUpdatingPurchaseId] = useState(null);
  const [sizeRows, setSizeRows] = useState([]);
  const [newSize, setNewSize] = useState('');
  const formRef = useRef(null);

  async function loadProducts() {
    try {
      setProducts(await getProducts());
      setLoadError('');
    } catch (error) {
      console.error(error);
      setLoadError('Error loading products.');
    }
  }

  useEffect(() => { loadProducts(); }, []);
  useEffect(() => {
    getPendingPurchases().then(setPendingPurchases).catch((error) => {
      console.error(error);
      setPurchaseError('Error loading pending orders.');
    });
  }, []);

  function resetForm() {
    formRef.current.reset();
    setSizeRows([]);
    setNewSize('');
    setMode('CREATE');
  }

  function selectProduct(product) {
    const { elements } = formRef.current;
    FORM_FIELDS.forEach((field) => { elements.namedItem(field).value = product[field] ?? ''; });
    setSizeRows((product.sizes ?? []).map(({ size, stock }) => ({
      size,
      stock: String(stock),
      originalStock: stock,
    })));
    setNewSize('');
    setMode('UPDATE');
  }

  /** Ejecuta la operación, avisa del resultado y recarga la tabla. */
  async function submit(operation) {
    try {
      const result = await operation();
      alert(result.message);
      resetForm();
      await loadProducts();
    } catch (error) {
      alert(`Error: ${describeError(error)}`);
    }
  }

  function handleSave() {
    const form = formRef.current;
    if (!form.checkValidity()) return form.reportValidity();

    const formData = new FormData(form);
    if (!form.elements.namedItem('image').files.length) formData.delete('image');

    if (
      !sizeRows.length ||
      sizeRows.length > 100 ||
      sizeRows.some(({ size, stock }) =>
        !SIZE_FORMAT.test(size) ||
        !/^\d+$/.test(stock) ||
        !Number.isSafeInteger(Number(stock)) ||
        Number(stock) > MAX_STOCK) ||
      new Set(sizeRows.map(({ size }) => size)).size !== sizeRows.length
    ) {
      return alert('Add unique numeric sizes and enter a valid non-negative stock for each size.');
    }
    formData.set('sizes', JSON.stringify(sizeRows.map(({ size, stock, originalStock }) => ({
      size,
      ...(originalStock === null || Number(stock) !== originalStock ? { stock: Number(stock) } : {}),
    }))));
    const price = String(formData.get('price'));
    if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(price) || !(Number(price) > 0)) {
      return alert('Please enter a valid price with up to two decimal places.');
    }

    return submit(() => saveProduct(mode === 'CREATE' ? 'POST' : 'PUT', formData));
  }

  function addSize() {
    if (!SIZE_FORMAT.test(newSize) || sizeRows.some(({ size }) => size === newSize)) {
      return alert('Enter a unique numeric size.');
    }
    if (sizeRows.length >= 100) return alert('A product can have at most 100 sizes.');
    setSizeRows((current) => [...current, { size: newSize, stock: '0', originalStock: null }]);
    setNewSize('');
  }

  function handleDelete() {
    const id = formRef.current.elements.namedItem('id').value;
    if (!id) return alert('Please select a product from the right list to be able to delete it.');
    if (!confirm(`Do you want to delete the product with ID: ${id}?`)) return undefined;

    return submit(() => deleteProduct(id));
  }

  async function handlePurchaseStatus(id, status) {
    setUpdatingPurchaseId(id);
    try {
      await updatePurchaseStatus(id, status);
      setPendingPurchases((current) => current.filter((purchase) => purchase.id_purchase !== id));
      setPurchaseError('');
    } catch (error) {
      setPurchaseError(describeError(error));
    } finally {
      setUpdatingPurchaseId(null);
    }
  }

  return (
    <>
      <h1>Welcome {user.username} (Admin)</h1>
      <section>
        <h2>Pending orders</h2>
        {purchaseError && <p className="form-hint form-message--error" role="alert">{purchaseError}</p>}
        {pendingPurchases.length ? (
          <div className="table-responsive">
            <table>
              <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Actions</th></tr></thead>
              <tbody>{pendingPurchases.map((purchase) => (
                <tr key={purchase.id_purchase}>
                  <td>
                    <strong>#{purchase.id_purchase}</strong>
                    <span className="status-badge status-badge--pending">
                      <i className="fa-solid fa-clock" aria-hidden="true" /> pending
                    </span>
                  </td>
                  <td>{purchase.customer}</td>
                  <td>{new Date(purchase.date).toLocaleDateString()}</td>
                  <td>{purchase.items.map((item) => (
                    <div key={item.id_detail}>
                      {item.product_name} · {item.size === null ? 'Size not recorded' : `Size ${item.size}`} × {item.quantity}
                    </div>
                  ))}</td>
                  <td><strong>${purchase.total.toFixed(2)}</strong></td>
                  <td>
                    <div className="table-actions">
                      <button type="button" className="btn btn-success btn-compact" disabled={updatingPurchaseId === purchase.id_purchase} onClick={() => handlePurchaseStatus(purchase.id_purchase, 'accepted')}>
                        <i className="fa-solid fa-check" aria-hidden="true" /> Accept
                      </button>
                      <button type="button" className="btn btn-danger btn-compact" disabled={updatingPurchaseId === purchase.id_purchase} onClick={() => handlePurchaseStatus(purchase.id_purchase, 'declined')}>
                        <i className="fa-solid fa-xmark" aria-hidden="true" /> Decline
                      </button>
                    </div>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : !purchaseError ? <p className="cart-empty">No pending orders.</p> : null}
      </section>
      <div className="crud-actions" role="group" aria-label="Product actions">
        <button
          type="button"
          className={`crud-mode-btn btn btn-quiet${mode === 'CREATE' ? ' active-mode' : ''}`}
          aria-pressed={mode === 'CREATE'}
          onClick={resetForm}
        >
          <i className="fa-solid fa-plus" aria-hidden="true" /> Add Product
        </button>
        <button
          type="button"
          className={`crud-mode-btn btn btn-quiet${mode === 'UPDATE' ? ' active-mode' : ''}`}
          aria-pressed={mode === 'UPDATE'}
          onClick={() => setMode('UPDATE')}
        >
          <i className="fa-solid fa-pen" aria-hidden="true" /> Update Product
        </button>
        <button type="button" className="btn btn-danger" onClick={handleDelete}>
          <i className="fa-solid fa-trash" aria-hidden="true" /> Delete Product
        </button>
        <button type="button" className="btn btn-quiet" onClick={resetForm}>
          <i className="fa-solid fa-eraser" aria-hidden="true" /> Clear Form
        </button>
      </div>
      <div className="crud-layout">
        <div className="crud-form-side">
          <form className="form" ref={formRef} onSubmit={(event) => event.preventDefault()}>
            <Field id="inputId" label="ID (Read Only)" type="number" name="id" placeholder="ID automatically" readOnly />
            <Field id="inputImage" label="Image Product" type="file" name="image" accept="image/jpeg,image/png,image/gif,image/webp" />
            <Field id="inputCategory" label="Select Category" as="select" name="category" required defaultValue="">
              <option value="" disabled>Select the category</option>
              <option value="men">Men</option>
              <option value="women">Women</option>
            </Field>
            <Field id="inputName" label="Product Name" type="text" name="name" required />
            <Field id="inputDescription" label="Description" type="text" name="description" required />
            <Field id="inputPrice" label="Price" type="number" name="price" min="0.01" max="99999999.99" step="0.01" required />
            <div className="size-editor">
              <label htmlFor="inputNewSize">Add size</label>
              <div>
                <input
                  id="inputNewSize"
                  type="text"
                  inputMode="numeric"
                  value={newSize}
                  onChange={(event) => setNewSize(event.target.value)}
                />
                <button type="button" className="btn btn-quiet btn-compact" onClick={addSize}>
                  <i className="fa-solid fa-plus" aria-hidden="true" /> Add size
                </button>
              </div>
              {sizeRows.length ? (
                <table>
                  <thead><tr><th>Size</th><th>Stock</th><th>Action</th></tr></thead>
                  <tbody>{sizeRows.map((row, index) => (
                    <tr key={row.size}>
                      <td>{row.size}</td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max={MAX_STOCK}
                          step="1"
                          value={row.stock}
                          aria-label={`Stock for size ${row.size}`}
                          onChange={(event) => setSizeRows((current) =>
                            current.map((item, rowIndex) =>
                              rowIndex === index ? { ...item, stock: event.target.value } : item,
                            ),
                          )}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-danger btn-compact"
                          aria-label={`Remove size ${row.size}`}
                          onClick={() => setSizeRows((current) => current.filter((_, rowIndex) => rowIndex !== index))}
                        >
                          <i className="fa-solid fa-trash" aria-hidden="true" /> Remove
                        </button>
                      </td>
                    </tr>
                  ))}</tbody>
                </table>
              ) : <p className="form-hint">Add at least one size. New sizes start with zero stock.</p>}
            </div>
            <button type="button" id="btn-submit-crud" className="btn btn-block" onClick={handleSave}>
              <i className={`fa-solid ${mode === 'CREATE' ? 'fa-plus' : 'fa-floppy-disk'}`} aria-hidden="true" />
              {mode === 'CREATE' ? 'Add New Product' : 'Update Product'}
            </button>
          </form>
        </div>
        <div className="crud-table-side">
          <h3>List of Products Available</h3>
          <div id="products-table-container" className="products-table-scroll">
            {loadError ? <p className="form-hint form-message--error" role="alert">{loadError}</p> : products.length ? (
              <table>
                <thead><tr><th>ID</th><th>Category</th><th>Name</th><th>Sizes / stock</th><th>Price</th><th>Action</th></tr></thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td><strong>{product.id}</strong></td>
                      <td>{product.category}</td>
                      <td>{product.name}</td>
                      <td>{(product.sizes ?? []).map(({ size, stock }) => `${size}: ${stock}`).join(', ') || 'No sizes'}</td>
                      <td>${Number(product.price).toFixed(2)}</td>
                      <td><button type="button" className="btn-select-prod" onClick={() => selectProduct(product)}>Select</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="cart-empty">No products registered.</p>}
          </div>
        </div>
      </div>
    </>
  );
}
