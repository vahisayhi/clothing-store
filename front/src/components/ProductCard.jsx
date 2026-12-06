import { useState } from 'react'
import { useCart } from '../context/CartContext.jsx'
import { formatPrice } from '../data/products.js'
import { BagIcon, HeartIcon } from './Icons.jsx'

export default function ProductCard({ product }) {
  const { addToCart } = useCart()
  const [isFavorite, setIsFavorite] = useState(false)
  const [added, setAdded] = useState(false)

  function handleAdd() {
    addToCart(product)
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1400)
  }

  return (
    <article className="product-card">
      <div className="product-image-wrap">
        <img className="product-image" src={product.image} alt={product.name} loading="lazy" />
        {product.label && <span className="product-label">{product.label}</span>}
        <button className={`favorite-button ${isFavorite ? 'is-favorite' : ''}`} aria-label={isFavorite ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'} onClick={() => setIsFavorite(!isFavorite)}>
          <HeartIcon />
        </button>
        <button className={`quick-add ${added ? 'is-added' : ''}`} onClick={handleAdd} aria-label={`Thêm ${product.name} vào giỏ`}>
          <BagIcon /> <span>{added ? 'Đã thêm' : 'Thêm vào giỏ'}</span>
        </button>
      </div>
      <div className="product-info">
        <div>
          <span className="product-category">{product.category} · {product.color}</span>
          <h3>{product.name}</h3>
        </div>
        <div className="product-prices">
          <span>{formatPrice(product.price)}</span>
          {product.oldPrice && <del>{formatPrice(product.oldPrice)}</del>}
        </div>
      </div>
    </article>
  )
}
