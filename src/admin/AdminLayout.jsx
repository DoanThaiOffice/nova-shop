import { useState, useEffect, useRef } from 'react'
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { SHOP } from '../config'

const p = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
const I = {
  home: <svg {...p}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></svg>,
  orders: <svg {...p}><path d="M6 2h12l2 4v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6z" /><path d="M4 6h16M9 11h6M9 15h6" /></svg>,
  users: <svg {...p}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.9.8 3.1 2.6 3.5 5.2" /></svg>,
  box: <svg {...p}><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="m3 8 9 5 9-5M12 13v8" /></svg>,
  tag: <svg {...p}><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" /><circle cx="7.5" cy="7.5" r="1.5" /></svg>,
  stock: <svg {...p}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>,
  news: <svg {...p}><path d="M4 4h13v16H6a2 2 0 0 1-2-2z" /><path d="M17 8h3v10a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h3" /></svg>,
  shield: <svg {...p}><path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>,
  ticket: <svg {...p}><path d="M3 8a2 2 0 0 0 0 4v4a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-4a2 2 0 0 1 0-4V5a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z" /><path d="M14 4v13" strokeDasharray="2 2" /></svg>,
  star: <svg {...p}><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" /></svg>,
  external: <svg {...p}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>,
  menu: <svg {...p}><path d="M4 7h16M4 12h16M4 17h16" /></svg>,
  logout: <svg {...p}><path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l4-4-4-4M14 12H4" /></svg>,
}

const GROUPS = [
  { items: [{ to: '/admin', label: 'Tổng quan', icon: I.home, end: true }] },
  { title: 'Bán hàng', items: [
    { to: '/admin/don-hang', label: 'Đơn hàng', icon: I.orders, perm: 'orders.view' },
    { to: '/admin/khach-hang', label: 'Khách hàng', icon: I.users, perm: 'customers.view' },
    { to: '/admin/ma-giam-gia', label: 'Mã giảm giá', icon: I.ticket, perm: 'coupons.manage' },
  ] },
  { title: 'Kho hàng', items: [
    { to: '/admin/san-pham', label: 'Sản phẩm', icon: I.box, perm: 'products.manage' },
    { to: '/admin/danh-muc', label: 'Danh mục', icon: I.tag, perm: 'products.manage' },
    { to: '/admin/ton-kho', label: 'Tồn kho', icon: I.stock, perm: 'inventory.manage' },
  ] },
  { title: 'Nội dung', items: [
    { to: '/admin/danh-gia', label: 'Đánh giá', icon: I.star, perm: 'reviews.manage' },
    { to: '/admin/bang-tin', label: 'Bảng tin', icon: I.news, perm: 'posts.manage' },
  ] },
  { title: 'Hệ thống', items: [{ to: '/admin/nhan-vien', label: 'Nhân viên & phân quyền', icon: I.shield, admin: true }] },
]

export default function AdminLayout() {
  const { profile, user, isAdmin, can, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const nav = useNavigate()
  const loc = useLocation()
  useEffect(() => { setOpen(false) }, [loc.pathname])

  // Trên điện thoại bảng hiển thị dạng thẻ: gắn tên cột vào từng ô để CSS in ra nhãn
  const contentRef = useRef(null)
  useEffect(() => {
    const el = contentRef.current
    if (!el) return
    const label = () => {
      el.querySelectorAll('table.table-rich').forEach((t) => {
        const heads = [...t.querySelectorAll('thead th')].map((th) => th.textContent.trim())
        t.querySelectorAll('tbody tr').forEach((tr) => {
          ;[...tr.children].forEach((td, i) => { if (td.dataset.label !== heads[i]) td.dataset.label = heads[i] || '' })
        })
      })
    }
    label()
    const obs = new MutationObserver(label)
    obs.observe(el, { childList: true, subtree: true })
    return () => obs.disconnect()
  }, [])

  const visible = (m) => (m.admin ? isAdmin : !m.perm || can(m.perm))
  const name = profile?.full_name || user?.email || ''

  return (
    <div className="admin">
      <aside className={`aside ${open ? 'open' : ''}`}>
        <Link to="/admin" className="aside-brand">
          <span className="brand">{SHOP.name}</span>
          <span className="aside-tag">Quản trị</span>
        </Link>
        <nav className="aside-nav">
          {GROUPS.map((g, gi) => {
            const items = g.items.filter(visible)
            if (!items.length) return null
            return (
              <div key={gi} className="aside-group">
                {g.title && <div className="aside-title">{g.title}</div>}
                {items.map((m) => (
                  <NavLink key={m.to} to={m.to} end={m.end}>{m.icon}<span>{m.label}</span></NavLink>
                ))}
              </div>
            )
          })}
        </nav>
        <div className="aside-foot">
          <Link to="/">{I.external}<span>Xem cửa hàng</span></Link>
        </div>
      </aside>
      {open && <div className="admin-overlay" onClick={() => setOpen(false)} />}

      <div className="admin-main">
        <header className="admin-top">
          <button className="hdr-icon admin-burger" onClick={() => setOpen(true)} aria-label="Mở menu">{I.menu}</button>
          <div className="grow" />
          <div className="admin-user">
            <div className="avatar">{name.charAt(0).toUpperCase()}</div>
            <div className="admin-user-text">
              <b>{name}</b>
              <span>{isAdmin ? 'Quản trị viên' : 'Nhân viên'}</span>
            </div>
            <button className="hdr-icon" title="Đăng xuất" aria-label="Đăng xuất" onClick={async () => { await signOut(); nav('/admin/dang-nhap') }}>{I.logout}</button>
          </div>
        </header>
        <div className="admin-content" ref={contentRef}>
          <Outlet />
        </div>
      </div>
    </div>
  )
}
