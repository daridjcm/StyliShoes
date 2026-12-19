import { useState } from 'react';

export default function ProductCard({ product, onAdd }) {
  const [selectedSize, setSelectedSize] = useState('');
  const sizes = product.sizes ?? [];
  const hasStock = sizes.some((item) => item.stock > 0);

  return (
    <div className="product-card">
      <img src={product.image_url || undefined} alt={product.name} loading="lazy" />
      <div className="product-card-info">
        <p className="product-name">{product.name}</p>
        <p className="product-description">{product.description}</p>
        <p className="product-price">${Number(product.price).toFixed(2)}</p>
        <label>
          Size
          <select value={selectedSize} onChange={(event) => setSelectedSize(event.target.value)}>
            <option value="">Choose a size</option>
            {sizes.map(({ size, stock }) => (
              <option key={size} value={size} disabled={stock === 0}>
                {size}{stock === 0 ? ' (out of stock)' : ` (${stock} available)`}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn btn-add-to-cart"
          disabled={!hasStock || !selectedSize}
          aria-label={`Add ${product.name} to cart`}
          onClick={() => onAdd(product.id, selectedSize)}
        >
          {hasStock ? <>Add <i className="fa-solid fa-cart-plus" aria-hidden="true" /></> : 'Sold out'}
        </button>
      </div>
    </div>
  );
}
