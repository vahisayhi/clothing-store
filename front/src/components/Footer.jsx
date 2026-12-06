import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="page-width footer-grid">
        <div className="footer-brand-block">
          <Link className="brand footer-brand" to="/">
            <span className="brand-mark">MỘC<span>.</span></span>
            <span className="brand-caption">STUDIO · EVERYDAY WEAR</span>
          </Link>
          <p>Những món đồ dễ mặc, ở lại lâu trong tủ đồ của bạn.</p>
        </div>
        <div className="footer-links">
          <strong>Khám phá</strong>
          <Link to="/shop">Cửa hàng</Link>
          <Link to="/outfit">Góc phối đồ</Link>
          <Link to="/cart">Giỏ hàng</Link>
        </div>
        <div className="footer-note">
          <strong>Ở đây, mình mặc thoải mái.</strong>
          <p>Mỗi ngày một chút tự tin, bắt đầu từ món đồ vừa vặn với bạn.</p>
        </div>
      </div>
      <div className="page-width footer-bottom">
        <span>© {new Date().getFullYear()} MỘC Studio</span>
        <span>Thiết kế tại Việt Nam</span>
      </div>
    </footer>
  )
}
