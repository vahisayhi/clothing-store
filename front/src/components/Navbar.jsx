import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useCart } from '../context/CartContext.jsx'
import { BagIcon, CloseIcon, MenuIcon, SearchIcon } from './Icons.jsx'

export default function Navbar() {
  const { items } = useCart()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0)

  function submitSearch(event) {
    event.preventDefault()
    navigate(`/shop?q=${encodeURIComponent(query)}`)
    setSearchOpen(false)
    setMenuOpen(false)
  }

  const navItems = [
    { label: 'Trang chủ', to: '/' },
    { label: 'Cửa hàng', to: '/shop' },
    { label: 'Phối đồ', to: '/outfit' },
  ]

  return (
    <>
      <div className="announcement">Giao hàng miễn phí cho đơn từ 800.000đ <span>✳</span> Đổi trả trong 7 ngày</div>
      <header className="site-header">
        <div className="header-inner page-width">
          <button className="icon-button mobile-menu-button" aria-label={menuOpen ? 'Đóng menu' : 'Mở menu'} onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
          <Link className="brand" to="/" aria-label="MỘC Studio — trang chủ">
            <span className="brand-mark">MỘC<span>.</span></span>
            <span className="brand-caption">STUDIO · EVERYDAY WEAR</span>
          </Link>
          <nav className={`main-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Điều hướng chính">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} onClick={() => setMenuOpen(false)}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="header-actions">
            <button className="icon-button search-toggle" aria-label="Tìm kiếm" onClick={() => setSearchOpen((open) => !open)}>
              {searchOpen ? <CloseIcon /> : <SearchIcon />}
            </button>
            <Link className="cart-link icon-button" to="/cart" aria-label={`Giỏ hàng, ${itemCount} sản phẩm`}>
              <BagIcon />
              <span>Giỏ hàng</span>
              <b className="cart-count">{itemCount}</b>
            </Link>
          </div>
        </div>
        {searchOpen && (
          <form className="header-search page-width" onSubmit={submitSearch}>
            <SearchIcon />
            <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Bạn đang tìm món gì?" aria-label="Tìm sản phẩm" />
            <button type="submit">Tìm kiếm</button>
          </form>
        )}
      </header>
    </>
  )
}
