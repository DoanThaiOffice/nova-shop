import { useState, useEffect } from 'react'
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { SHOP } from '../config'

const MENU = [
  { to: '/admin', label: 'Tổng quan', icon: '◧', end: true },
  { to: '/admin/don-hang', label: 'Đơn hàng', icon: '▤', perm: 'orders.view' },
  { to: '/admin/ton-kho', label: 'Tồn kho', icon: '▦', perm: 'inventory.manage' },
  { to: '/admin/san-pham', label: 'Sản phẩm', icon: '◫', perm: 'products.manage' },
  { to: '/admin/danh-muc', label: 'Danh mục', icon: '☰', perm: 'products.manage' },
  { to: '/admin/bang-tin', label: 'Bảng tin', icon: '✎', perm: 'posts.manage' },
  { to: '/admin/khach-hang', label: 'Khách hàng', icon: '☺', perm: 'customers.view' },
  { to: '/admin/nhan-vien', label: 'Nhân viên & phân quyền', icon: '⚿', admin: true },
]

export default function AdminLayout() {
  const { profile, user, isAdmin, can, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const nav = useNavigate()
  const loc = useLocation()
  useEffect(() => { setOpen(false) }, [loc.pathname])

  const items = MENU.filter((m) => (m.admin ? isAdmin : !m.perm || can(m.perm)))

  return (
    <div className="admin">
      <aside className={`admin-side ${open ? 'open' : ''}`}>
        <Link to="/admin" className="logo logo-light">{SHOP.name}<span className="logo-dot">.</span> <small>admin</small></Link>
        <nav>
          {items.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.end}>
              <span className="admin-ico">{m.icon}</span>{m.label}
            </NavLink>
          ))}
        </nav>
        <div className="admin-side-foot">
          <Link to="/">↗ Xem cửa hàng</Link>
        </div>
      </aside>
      {open && <div className="admin-overlay" onClick={() => setOpen(false)} />}
      <div className="admin-main">
        <header className="admin-top">
          <button className="icon-btn admin-burger" onClick={() => setOpen(true)}>☰</button>
          <div className="grow" />
          <div className="admin-user">
            <div className="avatar">{(profile?.full_name || user?.email || '?').charAt(0).toUpperCase()}</div>
            <div>
              <div className="small"><b>{profile?.full_name || user?.email}</b></div>
              <div className="muted tiny">{isAdmin ? 'Quản trị viên' : 'Nhân viên'}</div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={async () => { await signOut(); nav('/admin/dang-nhap') }}>Đăng xuất</button>
          </div>
        </header>
        <div className="admin-content">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
