import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useCart } from '../lib/cart'
import { SHOP } from '../config'
import { vnd, img } from '../lib/format'
import { ProductImage, QtyInput } from './UI'
import { useSocial } from '../lib/social'
import Assistant from './Assistant'

const Icon = {
  search: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
  user: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>,
  bag: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>,
  menu: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h16M4 12h16M4 17h16" /></svg>,
  close: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M6 6l12 12M18 6 6 18" /></svg>,
  heart: <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M12 20.5s-7.5-4.6-9.3-9.5C1.4 7.4 3.7 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.5 0 5.8 3.4 4.5 7-1.8 4.9-9.3 9.5-9.3 9.5z" /></svg>,
  chevron: <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="m6 9 6 6 6-6" /></svg>,
}

function Announcement() {
  const list = SHOP.announcements || []
  const [i, setI] = useState(0)
  useEffect(() => {
    if (list.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setInterval(() => setI((x) => (x + 1) % list.length), 4500)
    return () => clearInterval(t)
  }, [list.length])
  if (!list.length) return null
  return <div className="announce"><span key={i}>{list[i]}</span></div>
}

function Header({ categories }) {
  const { user, profile, isStaff } = useAuth()
  const { count, setOpen } = useCart()
  const { wish } = useSocial()
  const [mobile, setMobile] = useState(false)
  const [mega, setMega] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [q, setQ] = useState('')
  const nav = useNavigate()
  const loc = useLocation()
  const closeTimer = useRef()

  useEffect(() => { setMobile(false); setMega(false); setSearchOpen(false) }, [loc.pathname, loc.search])
  useEffect(() => { document.body.classList.toggle('drawer-open', mobile); return () => document.body.classList.remove('drawer-open') }, [mobile])

  const search = (e) => {
    e.preventDefault()
    if (q.trim()) nav(`/san-pham?q=${encodeURIComponent(q.trim())}`)
  }
  const openMega = () => { clearTimeout(closeTimer.current); setMega(true) }
  const closeMega = () => { closeTimer.current = setTimeout(() => setMega(false), 120) }

  return (
    <header className="hdr">
      <Announcement />
      <div className="hdr-bar">
        <div className="container hdr-inner">
          <button className="hdr-icon hdr-burger" onClick={() => setMobile(true)} aria-label="Mở menu">{Icon.menu}</button>
          <Link to="/" className="brand" aria-label={`${SHOP.name} - Trang chủ`}>{SHOP.name}</Link>

          <nav className="hdr-nav" aria-label="Danh mục chính">
            <div className="hdr-nav-item" onMouseEnter={openMega} onMouseLeave={closeMega}>
              <button className={`hdr-link ${mega ? 'is-open' : ''}`} aria-expanded={mega} onClick={() => setMega(!mega)}>
                Sản phẩm {Icon.chevron}
              </button>
              {mega && (
                <div className="mega" onMouseEnter={openMega} onMouseLeave={closeMega}>
                  <div className="container mega-inner">
                    <div className="mega-list">
                      <Link to="/san-pham" className="mega-all">Tất cả sản phẩm</Link>
                      {categories.map((c) => <Link key={c.id} to={`/danh-muc/${c.slug}`}>{c.name}</Link>)}
                    </div>
                    <div className="mega-tiles">
                      {categories.filter((c) => c.image_url).slice(0, 4).map((c) => (
                        <Link key={c.id} to={`/danh-muc/${c.slug}`} className="mega-tile">
                          <img src={img(c.image_url, 400)} alt="" loading="lazy" />
                          <span>{c.name}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
            <NavLink to="/hang-moi" className="hdr-link">Hàng mới</NavLink>
            <NavLink to="/uu-dai" className="hdr-link hdr-link-sale">Ưu đãi</NavLink>
            <NavLink to="/bang-tin" className="hdr-link">Bảng tin</NavLink>
          </nav>

          <div className="hdr-actions">
            <form className="hdr-search" onSubmit={search} role="search">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm áo thun, quần short..." aria-label="Tìm sản phẩm" />
              <button type="submit" className="hdr-icon" aria-label="Tìm">{Icon.search}</button>
            </form>
            <button className="hdr-icon hdr-search-toggle" onClick={() => setSearchOpen(!searchOpen)} aria-label="Tìm kiếm">{Icon.search}</button>
            {isStaff && <Link to="/admin" className="hdr-admin">Quản trị</Link>}
            <Link to="/yeu-thich" className="hdr-icon hdr-wish" aria-label={`Yêu thích, ${wish.size} sản phẩm`} title="Yêu thích">
              {Icon.heart}
              {wish.size > 0 && <span className="hdr-count hdr-count-dark">{wish.size}</span>}
            </Link>
            <Link to={user ? '/tai-khoan' : '/dang-nhap'} className="hdr-icon" aria-label="Tài khoản" title={user ? profile?.full_name || 'Tài khoản' : 'Đăng nhập'}>
              {Icon.user}
            </Link>
            <button className="hdr-icon hdr-cart" onClick={() => setOpen(true)} aria-label={`Giỏ hàng, ${count} sản phẩm`}>
              {Icon.bag}
              {count > 0 && <span className="hdr-count">{count}</span>}
            </button>
          </div>
        </div>
        {searchOpen && (
          <form className="container hdr-search-mobile" onSubmit={search}>
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm sản phẩm..." aria-label="Tìm sản phẩm" />
          </form>
        )}
      </div>

      {mobile && (
        <div className="drawer-backdrop" onMouseDown={() => setMobile(false)}>
          <aside className="drawer drawer-left mdrawer" onMouseDown={(e) => e.stopPropagation()} aria-label="Menu">
            <div className="mdrawer-head">
              <Link to="/" className="brand brand-sm" onClick={() => setMobile(false)}>{SHOP.name}</Link>
              <button className="mdrawer-close" onClick={() => setMobile(false)} aria-label="Đóng menu">{Icon.close}</button>
            </div>

            <div className="mdrawer-body">
              <form className="mdrawer-search" onSubmit={search} role="search">
                {Icon.search}
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm áo thun, quần short..." aria-label="Tìm sản phẩm" />
              </form>

              {user ? (
                <Link to="/tai-khoan" className="mdrawer-account" onClick={() => setMobile(false)}>
                  <span className="mdrawer-avatar">{(profile?.full_name || user.email || '?').trim().split(' ').pop()[0]}</span>
                  <span className="grow"><b>Chào, {profile?.full_name?.trim().split(' ').pop() || 'bạn'}</b><span>Đơn hàng và tài khoản của tôi</span></span>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
                </Link>
              ) : (
                <div className="mdrawer-auth">
                  <Link to="/dang-nhap" className="btn btn-primary" onClick={() => setMobile(false)}>Đăng nhập</Link>
                  <Link to="/dang-ky" className="btn btn-ghost" onClick={() => setMobile(false)}>Đăng ký</Link>
                </div>
              )}

              <div className="mdrawer-quick">
                <Link to="/hang-moi" onClick={() => setMobile(false)}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2.4 5 5.6.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.6-.8z" /></svg>
                  Hàng mới
                </Link>
                <Link to="/uu-dai" className="is-sale" onClick={() => setMobile(false)}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" /><circle cx="7.5" cy="7.5" r="1.5" /></svg>
                  Ưu đãi
                </Link>
                <Link to="/yeu-thich" onClick={() => setMobile(false)}>
                  {Icon.heart}
                  Yêu thích{wish.size > 0 && <span className="mdrawer-badge">{wish.size}</span>}
                </Link>
              </div>

              <div className="mdrawer-section">
                <div className="mdrawer-title">
                  <span>Danh mục</span>
                  <Link to="/san-pham" onClick={() => setMobile(false)}>Xem tất cả</Link>
                </div>
                <div className="mdrawer-cats">
                  {categories.map((c) => (
                    <Link key={c.id} to={`/danh-muc/${c.slug}`} className="mdrawer-cat" onClick={() => setMobile(false)}>
                      <span className="mdrawer-cat-img">{c.image_url ? <img src={img(c.image_url, 300)} alt="" loading="lazy" /> : <b>{c.name[0]}</b>}</span>
                      <span>{c.name}</span>
                    </Link>
                  ))}
                </div>
              </div>

              <nav className="mdrawer-links" aria-label="Liên kết khác">
                <Link to="/bang-tin" onClick={() => setMobile(false)}>Bảng tin</Link>
                {user && <Link to="/tai-khoan" onClick={() => setMobile(false)}>Đơn hàng của tôi</Link>}
                {isStaff && <Link to="/admin" onClick={() => setMobile(false)}>Trang quản trị</Link>}
              </nav>
            </div>

            <div className="mdrawer-foot">
              <a href={`tel:${SHOP.hotline.replace(/\s/g, '')}`} className="mdrawer-hotline">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" /></svg>
                <span><b>{SHOP.hotline}</b><span>Hỗ trợ {SHOP.hours || '8:00 – 22:00'}</span></span>
              </a>
              <p>Miễn phí giao hàng từ {(SHOP.freeShipFrom / 1000).toLocaleString('vi-VN')}K, đổi trả {SHOP.returnDays || 60} ngày</p>
            </div>
          </aside>
        </div>
      )}
    </header>
  )
}

function CartDrawer() {
  const { items, open, setOpen, update, remove, subtotal } = useCart()
  useEffect(() => { if (open) document.body.classList.add('drawer-open'); else if (!document.querySelector('.mdrawer')) document.body.classList.remove('drawer-open') }, [open])
  const nav = useNavigate()
  if (!open) return null
  const left = SHOP.freeShipFrom - subtotal
  return (
    <div className="drawer-backdrop" onMouseDown={() => setOpen(false)}>
      <aside className="drawer" onMouseDown={(e) => e.stopPropagation()} aria-label="Giỏ hàng">
        <div className="drawer-head">
          <h3>Giỏ hàng ({items.length})</h3>
          <button className="hdr-icon" onClick={() => setOpen(false)} aria-label="Đóng giỏ hàng">{Icon.close}</button>
        </div>
        {items.length > 0 && (
          <div className="freeship">
            {left > 0 ? <>Mua thêm <b>{vnd(left)}</b> để được miễn phí giao hàng</> : <>Đơn của bạn được <b>miễn phí giao hàng</b></>}
            <div className="freeship-bar"><span style={{ width: `${Math.min(100, (subtotal / SHOP.freeShipFrom) * 100)}%` }} /></div>
          </div>
        )}
        <div className="drawer-body">
          {items.length === 0 && (
            <div className="drawer-empty">
              <p>Giỏ hàng của bạn đang trống.</p>
              <button className="btn btn-primary" onClick={() => { setOpen(false); nav('/san-pham') }}>Bắt đầu mua sắm</button>
            </div>
          )}
          {items.map((i) => (
            <div className="cart-line" key={i.variant_id}>
              <ProductImage src={i.image} name={i.name} className="cart-thumb" w={200} />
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
            <button className="btn btn-primary btn-block btn-lg" onClick={() => { setOpen(false); nav('/thanh-toan') }}>Thanh toán</button>
            <button className="btn btn-ghost btn-block" onClick={() => { setOpen(false); nav('/gio-hang') }}>Xem giỏ hàng</button>
          </div>
        )}
      </aside>
    </div>
  )
}

function Footer({ categories }) {
  return (
    <footer className="ftr">
      <div className="container ftr-top">
        <div className="ftr-brand">
          <div className="brand brand-light">{SHOP.name}</div>
          <p>{SHOP.slogan}.</p>
          <p className="ftr-contact">
            Hotline <a href={`tel:${SHOP.hotline.replace(/\s/g, '')}`}>{SHOP.hotline}</a><br />
            Email <a href={`mailto:${SHOP.email}`}>{SHOP.email}</a>
          </p>
        </div>
        <div className="ftr-col">
          <h4>Sản phẩm</h4>
          {categories.slice(0, 6).map((c) => <Link key={c.id} to={`/danh-muc/${c.slug}`}>{c.name}</Link>)}
        </div>
        <div className="ftr-col">
          <h4>Hỗ trợ khách hàng</h4>
          <Link to="/bang-tin/doi-tra-60-ngay">Chính sách đổi trả</Link>
          <Link to="/bang-tin/mien-phi-giao-hang-500k">Giao hàng</Link>
          <Link to="/tai-khoan">Theo dõi đơn hàng</Link>
          <Link to="/bang-tin">Tin tức và ưu đãi</Link>
        </div>
        <div className="ftr-col">
          <h4>Cửa hàng</h4>
          <span>{SHOP.address}</span>
          <span>Mở cửa 8:00 – 22:00 mỗi ngày</span>
        </div>
      </div>
      <div className="container ftr-bottom">
        <span>© {new Date().getFullYear()} {SHOP.name}</span>
        <span>Thanh toán khi nhận hàng hoặc chuyển khoản</span>
      </div>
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
      <Assistant />
    </div>
  )
}
