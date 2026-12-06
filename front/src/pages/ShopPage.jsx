import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import { getProducts } from '../services/api.js'

const categories = ['Tất cả', 'Áo', 'Quần & Váy', 'Giày', 'Phụ kiện']

export default function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sort, setSort] = useState('featured')
  const query = searchParams.get('q') || ''
  const category = searchParams.get('category') || 'Tất cả'

  useEffect(() => {
    let active = true
    getProducts()
      .then((data) => { if (active) setProducts(data) })
      .catch(() => { if (active) setError('Chưa tải được sản phẩm. Bạn thử tải lại trang nhé.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const visibleProducts = useMemo(() => {
    const filtered = products.filter((product) => {
      const matchesCategory = category === 'Tất cả'
        || (category === 'Quần & Váy' ? ['Quần', 'Váy'].includes(product.category) : product.category === category)
      const matchesQuery = `${product.name} ${product.category} ${product.color}`.toLowerCase().includes(query.trim().toLowerCase())
      return matchesCategory && matchesQuery
    })
    if (sort === 'price-asc') filtered.sort((a, b) => a.price - b.price)
    if (sort === 'price-desc') filtered.sort((a, b) => b.price - a.price)
    return filtered
  }, [products, category, query, sort])

  function updateFilter(key, value) {
    const next = new URLSearchParams(searchParams)
    if (value && value !== 'Tất cả') next.set(key, value)
    else next.delete(key)
    setSearchParams(next)
  }

  return (
    <div className="page-width shop-page">
      <div className="page-intro">
        <span className="eyebrow">MỘC STUDIO · EVERYDAY WEAR</span>
        <h1>Tủ đồ <em>của bạn.</em></h1>
        <p>Những món đồ dễ mặc, dễ phối và thật thoải mái.</p>
      </div>
      <div className="shop-toolbar">
        <div className="filter-pills" aria-label="Lọc theo danh mục">
          {categories.map((item) => (
            <button className={`filter-pill ${category === item ? 'is-selected' : ''}`} key={item} onClick={() => updateFilter('category', item)}>{item}</button>
          ))}
        </div>
        <label className="sort-select"><span>Sắp xếp</span>
          <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sắp xếp sản phẩm">
            <option value="featured">Mới & nổi bật</option>
            <option value="price-asc">Giá: thấp đến cao</option>
            <option value="price-desc">Giá: cao đến thấp</option>
          </select>
        </label>
      </div>
      {query && <p className="search-result-label">Kết quả cho “{query}” <button onClick={() => updateFilter('q', '')}>Xóa tìm kiếm</button></p>}
      <p className="result-count">{loading ? 'Đang tải sản phẩm…' : `${visibleProducts.length} sản phẩm`}</p>
      {error ? <div className="empty-state"><p>{error}</p></div> : visibleProducts.length > 0 ? (
        <div className="product-grid shop-product-grid">{visibleProducts.map((product) => <ProductCard key={product.id} product={product} />)}</div>
      ) : !loading ? (
        <div className="empty-state"><span>✳</span><h2>Chưa tìm thấy món đồ này.</h2><p>Thử một từ khóa khác hoặc xem tất cả sản phẩm nhé.</p><button className="button button-dark" onClick={() => setSearchParams({})}>Xem tất cả sản phẩm</button></div>
      ) : null}
    </div>
  )
}
