import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../context/CartContext.jsx'
import { formatPrice } from '../data/products.js'
import { MinusIcon, PlusIcon, TrashIcon } from '../components/Icons.jsx'

export default function CartPage() {
  const { items, updateQuantity, removeFromCart } = useCart()
  const [orderPlaced, setOrderPlaced] = useState(false)
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
  const shipping = subtotal === 0 || subtotal >= 800000 ? 0 : 30000

  if (orderPlaced) {
    return (
      <div className="page-width empty-cart order-success">
        <span className="success-mark">✓</span>
        <span className="eyebrow">CẢM ƠN BẠN</span>
        <h1>Đơn hàng đã <em>được ghi nhận.</em></h1>
        <p>Đây là bước mô phỏng giao diện. Khi có backend, bạn có thể nối nút này với luồng đặt hàng thật.</p>
        <Link className="button button-dark" to="/shop">Tiếp tục mua sắm</Link>
      </div>
    )
  }

  return (
    <div className="page-width cart-page">
      <div className="page-intro cart-intro"><span className="eyebrow">MỘC STUDIO</span><h1>Giỏ hàng <em>của bạn.</em></h1></div>
      {items.length === 0 ? (
        <div className="empty-cart">
          <span className="empty-bag">M</span>
          <h2>Giỏ hàng đang trống.</h2>
          <p>Có thể món đồ hợp gu bạn đang chờ ở cửa hàng.</p>
          <Link className="button button-dark" to="/shop">Khám phá sản phẩm</Link>
        </div>
      ) : (
        <div className="cart-layout">
          <section className="cart-items" aria-label="Sản phẩm trong giỏ">
            <div className="cart-list-heading"><span>Sản phẩm ({items.length})</span><span>Tạm tính</span></div>
            {items.map((item) => (
              <article className="cart-item" key={item.id}>
                <img src={item.image} alt={item.name} />
                <div className="cart-item-info">
                  <span className="product-category">{item.category} · {item.color}</span>
                  <h2>{item.name}</h2>
                  <span className="cart-item-price">{formatPrice(item.price)}</span>
                  <div className="quantity-control" aria-label={`Số lượng ${item.name}`}>
                    <button aria-label="Giảm số lượng" onClick={() => updateQuantity(item.id, item.quantity - 1)}><MinusIcon /></button>
                    <span>{item.quantity}</span>
                    <button aria-label="Tăng số lượng" onClick={() => updateQuantity(item.id, item.quantity + 1)}><PlusIcon /></button>
                  </div>
                </div>
                <div className="cart-item-end"><strong>{formatPrice(item.price * item.quantity)}</strong><button className="remove-button" onClick={() => removeFromCart(item.id)} aria-label={`Xóa ${item.name}`}><TrashIcon /></button></div>
              </article>
            ))}
            <Link className="continue-link" to="/shop">← Tiếp tục xem sản phẩm</Link>
          </section>

          <aside className="order-summary">
            <span className="eyebrow">TÓM TẮT ĐƠN HÀNG</span>
            <h2>Một chút <em>niềm vui.</em></h2>
            <div className="summary-line"><span>Tạm tính</span><span>{formatPrice(subtotal)}</span></div>
            <div className="summary-line"><span>Phí giao hàng</span><span>{shipping === 0 ? 'Miễn phí' : formatPrice(shipping)}</span></div>
            {subtotal > 0 && subtotal < 800000 && <p className="shipping-hint">Mua thêm {formatPrice(800000 - subtotal)} để được miễn phí giao hàng.</p>}
            <div className="summary-total"><span>Tổng cộng</span><strong>{formatPrice(subtotal + shipping)}</strong></div>
            <button className="button button-dark checkout-button" onClick={() => setOrderPlaced(true)}>Tiến hành đặt hàng <span>→</span></button>
            <p className="checkout-note">Thanh toán sẽ được kết nối sau khi có backend.</p>
          </aside>
        </div>
      )}
    </div>
  )
}
