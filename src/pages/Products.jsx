import { useCallback, useEffect, useState } from 'react';
import Breadcrumb from '../components/Breadcrumb.jsx';
import CartModal from '../components/CartModal.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { Footer, SiteHeader } from '../components/Layout.jsx';
import { useCart } from '../hooks/useCart.js';
import { ROUTES, navigate } from '../routes.js';
import { createPurchase, describeError, downloadInvoice, getLatestPurchaseId, getProducts } from '../services/api.js';
import { getUser } from '../services/session.js';

/** Devuelve el usuario logueado o lo manda a iniciar sesión. */
async function requireUser(message) {
  const user = await getUser();
  if (!user) {
    alert(message);
    navigate(ROUTES.login);
  }
  return user;
}

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [lastPurchaseId, setLastPurchaseId] = useState(null);
  const cart = useCart(products);

  useEffect(() => {
    getProducts().then(setProducts).catch((error) => console.error('Error fetching products:', error));
  }, []);

  const closeCart = useCallback(() => setIsCartOpen(false), []);

  async function checkout() {
    if (!cart.count) return alert('Your cart is already empty.');
    if (cart.items.some((item) => !item.size)) return alert('Choose a size for every item in your cart.');

    const user = await requireUser('Please log in to complete your purchase. Your cart items will be saved!');
    if (!user || !confirm(`Proceed to checkout with ${cart.count} item(s)?`)) return;

    try {
      const { message, id_purchase } = await createPurchase({
        items: cart.items.map(({ product, size, quantity }) => ({
          id_product: product.id,
          size,
          quantity,
        }))
      });
      setLastPurchaseId(id_purchase);
      alert(message);
      cart.clear();
      closeCart();
      try {
        setProducts(await getProducts());
      } catch (refreshError) {
        console.error('Error refreshing product stock:', refreshError);
        alert(`Purchase completed, but stock could not be refreshed: ${describeError(refreshError)}`);
      }
      if (confirm('Download invoice now?')) await downloadInvoice(id_purchase);
    } catch (error) {
      alert(`Error processing purchase: ${describeError(error)}`);
    }
  }

  async function invoice() {
    const user = await requireUser('Please log in.');
    if (!user) return;

    try {
      const purchaseId = lastPurchaseId ?? await getLatestPurchaseId();
      await downloadInvoice(purchaseId);
    } catch (error) {
      alert(`Could not download the invoice: ${describeError(error)}`);
    }
  }

  return (
    <>
      <SiteHeader>
        <button
          type="button"
          id="cart-btn"
          className="btn btn-quiet"
          aria-label={`Open shopping cart, ${cart.count} items`}
          onClick={() => setIsCartOpen(true)}
        >
          <i className="fa-solid fa-cart-shopping" aria-hidden="true" /> Cart ({cart.count})
        </button>
      </SiteHeader>
      <Breadcrumb page="Products" />
      <main id="main-content">
        <section>
          <h2>Products</h2>
          <div id="product-list" className="product-grid">
            {products.length
              ? products.map((product) => <ProductCard key={product.id} product={product} onAdd={cart.add} />)
              : (
                <div className="empty-state" role="status">
                  <i className="fa-solid fa-box-open" aria-hidden="true" />
                  <p>No products available at the moment.</p>
                </div>
              )}
          </div>
        </section>
        <CartModal
          open={isCartOpen}
          items={cart.items}
          total={cart.total}
          onClose={closeCart}
          onRemove={cart.remove}
          onSizeChange={cart.updateSize}
          onQuantityChange={cart.updateQuantity}
          onCheckout={checkout}
          onInvoice={invoice}
        />
      </main>
      <Footer />
    </>
  );
}
