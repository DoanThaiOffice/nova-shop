import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useCart } from '../lib/cart'
import { SHOP } from '../config'
import { vnd } from '../lib/format'
import { ProductImage, QtyInput } from './UI'

function Header({ categories }) {
  const { user, profile, isStaff } = useAuth()
  const { count, setOpen } = useCart()
  const [menu, setMenu] = useState(false)
  const [q, setQ] = useState('')
  const nav = useNavigate()
  const loc = useLocation()

  useEffect(() => { setMenu(false) }, [loc.pathname])

  const search = (e) => {
    e.preventDefault()
    nav(`/san-pham?q=${encodeURIComponent(q.trim())}`)
  }

  return (
    <header className="header">
      <div className="topbar">
        Miễn phí giao hàng cho đơn từ {vnd(SHOP.freeShipFrom)} · Đổi trả 60 ngày
      </div>
      <div className="header-main container">
        <button className="icon-btn burger" onClick={() => setMenu(!menu)} aria-label="Menu">☰</button>
        <Link to="/" className="logo">
          {SHOP.name}
          <span className="logo-dot">.</span>
        </Link>
        <nav className={`nav ${menu ? 'nav-open' : ''}`}>
          <NavLink to="/san-pham" end>Tất cả</NavLink>
          {categories.map((c) => (
            <NavLink key={c.id} to={`/danh-muc/${c.slug}`}>{c.name}</NavLink>
          ))}
          <NavLink to="/bang-tin">Bảng tin</NavLink>
        </nav>
        <form className="search" onSubmit={search}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm sản phẩm..." />
          <button aria-label="Tìm">⌕</button>
        </form>
        <div className="header-actions">
          {isStaff && (
            <Link to="/admin" className="pill pill-dark">Quản trị</Link>
          )}
          <Link to={user ? '/tai-khoan' : '/dang-nhap'} className="icon-btn" title="Tài khoản">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>
            <span className="hide-sm">{user ? (profile?.full_name?.split(' ').pop() || 'Tài khoản') : 'Đăng nhập'}</span>
          </Link>
          <button className="icon-btn cart-btn" onClick={() => setOpen(true)} aria-label="Giỏ hàng">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>
            {count > 0 && <span className="cart-count">{count}</span>}
          </button>
        </div>
      </div>
    </header>
  )
}

function CartDrawer() {
  const { items, open, setOpen, update, remove, subtotal } = useCart()
  const nav = useNavigate()
  if (!open) return null
  const left = SHOP.freeShipFrom - subtotal
  return (
    <div className="drawer-backdrop" onMouseDown={() => setOpen(false)}>
      <aside className="drawer" onMouseDown={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <h3>Giỏ hàng ({items.length})</h3>
          <button className="icon-btn" onClick={() => setOpen(false)}>✕</button>
        </div>
        {items.length > 0 && (
          <div className="freeship">
            {left > 0 ? <>Mua thêm <b>{vnd(left)}</b> để được miễn phí giao hàng</> : <>Đơn hàng của bạn được <b>miễn phí giao hàng</b> 🎉</>}
            <div className="freeship-bar"><span style={{ width: `${Math.min(100, (subtotal / SHOP.freeShipFrom) * 100)}%` }} /></div>
          </div>
        )}
        <div className="drawer-body">
          {items.length === 0 && <p className="muted center pad">Giỏ hàng đang trống.</p>}
          {items.map((i) => (
            <div className="cart-line" key={i.variant_id}>
              <ProductImage src={i.image} name={i.name} className="cart-thumb" />
              <div className="cart-line-info">
                <Link to={`/san-pham/${i.slug}`} onClick={() => setOpen(false)} className="cart-line-name">{i.name}</Link>
                <div className="muted small">{i.color} / {i.size}</div>
                <div className="cart-line-row">
                  <QtyInput value={i.quantity} max={i.stock} onChange={(v) => update(i.variant_id, v)} />
                  <strong>{vnd(i.price * i.quantity)}</strong>
                </div>
              </div>
              <button className="link-btn small" onClick={() => remove(i.variant_id)}>Xóa</button>
            </div>
          ))}
        </div>
        {items.length > 0 && (
          <div className="drawer-foot">
            <div className="row-between"><span>Tạm tính</span><strong>{vnd(subtotal)}</strong></div>
            <button className="btn btn-primary btn-block" onClick={() => { setOpen(false); nav('/thanh-toan') }}>Thanh toán</button>
            <button className="btn btn-ghost btn-block" onClick={() => { setOpen(false); nav('/gio-hang') }}>Xem giỏ hàng</button>
          </div>
        )}
      </aside>
    </div>
  )
}

function Footer({ categories }) {
  return (
    <footer className="footer">
      <div className="container footer-grid">
        <div>
          <div className="logo logo-light">{SHOP.name}<span className="logo-dot">.</span></div>
          <p className="footer-slogan">{SHOP.slogan}</p>
        </div>
        <div>
          <h4>Sản phẩm</h4>
          {categories.slice(0, 6).map((c) => <Link key={c.id} to={`/danh-muc/${c.slug}`}>{c.name}</Link>)}
        </div>
        <div>
          <h4>Hỗ trợ</h4>
          <Link to="/bang-tin">Chính sách & tin tức</Link>
          <Link to="/tai-khoan">Tra cứu đơn hàng</Link>
          <span>Hotline: {SHOP.hotline}</span>
          <span>Email: {SHOP.email}</span>
        </div>
        <div>
          <h4>Cửa hàng</h4>
          <span>{SHOP.address}</span>
        </div>
      </div>
      <div className="container footer-bottom">© {new Date().getFullYear()} {SHOP.name}. All rights reserved.</div>
    </footer>
  )
}

export default function ShopLayout() {
  const [categories, setCategories] = useState([])
  useEffect(() => {
    supabase.from('categories').select('*').order('sort_order').then(({ data }) => setCategories(data || []))
  }, [])
  return (
    <div className="shop">
      <Header categories={categories} />
      <main className="main">
        <Outlet context={{ categories }} />
      </main>
      <Footer categories={categories} />
      <CartDrawer />
    </div>
  )
}
