import { Link } from 'react-router-dom'
import ProductCard from '../components/ProductCard.jsx'
import { ArrowIcon } from '../components/Icons.jsx'
import { products } from '../data/products.js'

const categories = [
  { name: 'Áo', note: 'Mặc đẹp mỗi ngày', image: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=900&q=85' },
  { name: 'Quần & Váy', note: 'Vừa vặn với bạn', image: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=85' },
  { name: 'Phụ kiện', note: 'Điểm chạm cuối cùng', image: 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=85' },
]

export default function HomePage() {
  return (
    <>
      <section className="hero page-width">
        <div className="hero-copy">
          <span className="eyebrow"><i /> Bộ sưu tập mới · Thu 2026</span>
          <h1>Mặc theo<br />cách <em>của bạn.</em></h1>
          <p>Quần áo thoải mái, dễ phối và luôn vừa vặn với những ngày rất riêng của bạn.</p>
          <div className="hero-actions">
            <Link className="button button-dark" to="/shop">Khám phá bộ sưu tập <ArrowIcon /></Link>
            <Link className="text-link" to="/outfit">Thử phối đồ <span>↗</span></Link>
          </div>
          <div className="hero-note"><span>✳</span> Đồ đẹp để mặc nhiều lần, theo nhiều cách.</div>
        </div>
        <div className="hero-visual">
          <img src="https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1400&q=90" alt="Người mẫu trong trang phục tối giản của MỘC Studio" />
          <div className="hero-image-label"><span>01 / 04</span><b>Chất liệu tự nhiên<br />cho ngày thường.</b></div>
          <span className="hero-sticker">MẶC<br />THẬT<br />THÍCH</span>
        </div>
        <div className="hero-side-note">THU ĐÔNG 2026 <span>—</span> MỘC STUDIO</div>
      </section>

      <section className="benefits-row page-width" aria-label="Ưu điểm mua hàng">
        <div><span>01</span><p><b>Vải chọn kỹ</b><small>Ưu tiên chất liệu dễ chịu</small></p></div>
        <div><span>02</span><p><b>Dễ phối mỗi ngày</b><small>Ít món, nhiều cách mặc</small></p></div>
        <div><span>03</span><p><b>Giao hàng toàn quốc</b><small>Miễn phí từ 800.000đ</small></p></div>
      </section>

      <section className="section-block page-width">
        <div className="section-heading">
          <div><span className="eyebrow">Chọn theo tâm trạng</span><h2>Món đồ cho <em>ngày hôm nay.</em></h2></div>
          <Link className="text-link" to="/shop">Xem tất cả <ArrowIcon /></Link>
        </div>
        <div className="category-grid">
          {categories.map((category) => (
            <Link className="category-tile" to={`/shop?category=${encodeURIComponent(category.name)}`} key={category.name}>
              <img src={category.image} alt="" loading="lazy" />
              <div className="category-tile-copy"><span>{category.note}</span><h3>{category.name}</h3></div>
              <span className="category-arrow"><ArrowIcon /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section-block page-width arrivals-section">
        <div className="section-heading">
          <div><span className="eyebrow">Vừa lên kệ</span><h2>Đồ mới, <em>mặc ngay.</em></h2></div>
          <Link className="text-link" to="/shop">Tất cả sản phẩm <ArrowIcon /></Link>
        </div>
        <div className="product-grid">
          {products.slice(0, 4).map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
      </section>

      <section className="outfit-callout page-width">
        <div className="outfit-callout-copy">
          <span className="eyebrow">Một chút cảm hứng</span>
          <h2>Chưa biết mặc gì?<br /><em>Thử phối một bộ.</em></h2>
          <p>Chọn áo, quần hoặc váy, thêm đôi giày bạn thích — thế là có ngay một bộ đồ của riêng mình.</p>
          <Link className="button button-light" to="/outfit">Bắt đầu phối đồ <ArrowIcon /></Link>
        </div>
        <div className="outfit-callout-image"><img src="https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=85" alt="Gợi ý phối đồ từ MỘC Studio" loading="lazy" /><span>LOOKBOOK 01<br />MỘC GIRL</span></div>
      </section>
    </>
  )
}
