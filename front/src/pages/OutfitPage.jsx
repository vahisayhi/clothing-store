import { useMemo, useState } from 'react'
import { products, formatPrice } from '../data/products.js'
import { useCart } from '../context/CartContext.jsx'
import { BagIcon } from '../components/Icons.jsx'

const outfitCategories = [
  { key: 'top', label: 'Áo', types: ['Áo'] },
  { key: 'bottom', label: 'Quần / Váy', types: ['Quần', 'Váy'] },
  { key: 'shoes', label: 'Giày', types: ['Giày'] },
]

const initialOutfit = {
  top: products.find((product) => product.id === 'ao-so-mi-linen'),
  bottom: products.find((product) => product.id === 'quan-au-ong-dung'),
  shoes: products.find((product) => product.id === 'giay-loafer-da'),
}

export default function OutfitPage() {
  const [outfit, setOutfit] = useState(initialOutfit)
  const [activeCategory, setActiveCategory] = useState('top')
  const [added, setAdded] = useState(false)
  const { addToCart } = useCart()
  const selectedCategory = outfitCategories.find((category) => category.key === activeCategory)
  const options = products.filter((product) => selectedCategory.types.includes(product.category))
  const total = useMemo(() => Object.values(outfit).reduce((sum, item) => sum + item.price, 0), [outfit])

  function chooseProduct(product) {
    setOutfit((current) => ({ ...current, [activeCategory]: product }))
  }

  function addOutfit() {
    Object.values(outfit).forEach((product) => addToCart(product))
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1600)
  }

  return (
    <div className="page-width outfit-page">
      <div className="page-intro outfit-intro">
        <span className="eyebrow">GÓC PHỐI ĐỒ MỘC</span>
        <h1>Ghép một bộ <em>thật bạn.</em></h1>
        <p>Chọn từng món bạn thích. Thay đổi đến khi thấy đúng gu của mình.</p>
      </div>

      <div className="outfit-layout">
        <section className="outfit-builder" aria-label="Chọn sản phẩm phối đồ">
          <div className="builder-heading">
            <div><span className="eyebrow">Bước {outfitCategories.findIndex((item) => item.key === activeCategory) + 1} / 3</span><h2>Chọn <em>{selectedCategory.label.toLowerCase()}.</em></h2></div>
            <div className="builder-tabs">
              {outfitCategories.map((category, index) => (
                <button className={activeCategory === category.key ? 'is-active' : ''} key={category.key} onClick={() => setActiveCategory(category.key)}>
                  <span>0{index + 1}</span>{category.label}
                </button>
              ))}
            </div>
          </div>
          <div className="outfit-options">
            {options.map((product) => (
              <button className={`outfit-option ${outfit[activeCategory].id === product.id ? 'is-picked' : ''}`} key={product.id} onClick={() => chooseProduct(product)}>
                <span className="option-image"><img src={product.image} alt="" loading="lazy" /></span>
                <span className="option-info"><b>{product.name}</b><small>{product.color}</small><strong>{formatPrice(product.price)}</strong></span>
                <span className="option-radio" aria-hidden="true">{outfit[activeCategory].id === product.id ? '✓' : ''}</span>
              </button>
            ))}
          </div>
          <div className="builder-footnote">Bạn có thể quay lại thay đổi bất cứ món nào.</div>
        </section>

        <aside className="outfit-preview-panel">
          <div className="preview-topline"><span>GỢI Ý CỦA BẠN</span><span>LOOK 01</span></div>
          <div className="preview-items">
            {outfitCategories.map((category) => {
              const product = outfit[category.key]
              return (
                <button className="preview-item" key={category.key} onClick={() => setActiveCategory(category.key)}>
                  <img src={product.image} alt={product.name} />
                  <span><small>{category.label}</small><b>{product.name}</b></span>
                  <span className="preview-edit">Sửa</span>
                </button>
              )
            })}
          </div>
          <div className="preview-total"><span>Tổng giá bộ đồ</span><strong>{formatPrice(total)}</strong></div>
          <button className={`button button-dark preview-add ${added ? 'is-success' : ''}`} onClick={addOutfit}>
            <BagIcon /> {added ? 'Đã thêm cả bộ vào giỏ' : 'Thêm cả bộ vào giỏ'}
          </button>
          <p className="preview-note">Món đồ của bạn, theo cách của bạn.</p>
        </aside>
      </div>
    </div>
  )
}
