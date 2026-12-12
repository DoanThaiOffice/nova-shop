import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { useSocial } from '../lib/social'
import { vnd, dateTime } from '../lib/format'
import { Spinner, StatusBadge, Field, Empty } from '../components/UI'
import { PasswordInput } from '../components/AuthInputs'

const TABS = [
  { key: 'orders', label: 'Đơn hàng của tôi' },
  { key: 'profile', label: 'Thông tin cá nhân' },
  { key: 'security', label: 'Đổi mật khẩu' },
]

function Orders({ user }) {
  const [orders, setOrders] = useState(null)
  useEffect(() => {
    supabase.from('orders').select('id, code, status, total, created_at, order_items(id, product_name, quantity)')
      .eq('user_id', user.id).order('created_at', { ascending: false })
      .then(({ data }) => setOrders(data || []))
  }, [user])
  if (orders === null) return <Spinner />
  if (!orders.length)
    return <Empty title="Bạn chưa có đơn hàng nào"><Link to="/san-pham" className="btn btn-primary">Mua sắm ngay</Link></Empty>
  return (
    <div className="order-list">
      {orders.map((o) => (
        <Link key={o.id} to={`/don-hang/${o.id}`} className="order-card">
          <div className="order-card-top">
            <b>{o.code}</b>
            <StatusBadge status={o.status} />
          </div>
          <div className="muted small">{dateTime(o.created_at)}</div>
          <div className="order-card-items small">
            {o.order_items.slice(0, 2).map((i) => `${i.product_name} × ${i.quantity}`).join(', ')}
            {o.order_items.length > 2 && ` và ${o.order_items.length - 2} sản phẩm khác`}
          </div>
          <div className="order-card-bottom">
            <span className="muted small">{o.order_items.length} sản phẩm</span>
            <strong>{vnd(o.total)}</strong>
          </div>
        </Link>
      ))}
    </div>
  )
}

function Profile({ user, profile, refreshProfile }) {
  const toast = useToast()
  const [form, setForm] = useState({ full_name: '', phone: '', address: '' })
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (profile) setForm({ full_name: profile.full_name || '', phone: profile.phone || '', address: profile.address || '' })
  }, [profile])
  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.from('profiles').update(form).eq('id', user.id)
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    refreshProfile()
    toast('Đã lưu thông tin')
  }
  return (
    <form className="panel-card stack" onSubmit={save}>
      <div>
        <h2 className="panel-title">Thông tin cá nhân</h2>
        <p className="muted small">Dùng để điền sẵn khi bạn đặt hàng.</p>
      </div>
      <div className="form-grid">
        <Field label="Họ và tên"><input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} autoComplete="name" /></Field>
        <Field label="Số điện thoại"><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" autoComplete="tel" /></Field>
      </div>
      <Field label="Email đăng nhập" hint="Email không đổi được tại đây"><input value={user.email} disabled /></Field>
      <Field label="Địa chỉ nhận hàng"><textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
      <div><button className="btn btn-primary" disabled={busy}>{busy ? 'Đang lưu' : 'Lưu thông tin'}</button></div>
    </form>
  )
}

function Security({ user }) {
  const toast = useToast()
  const isOAuthOnly = user.app_metadata?.provider && user.app_metadata.provider !== 'email' && !(user.identities || []).some((i) => i.provider === 'email')
  const [f, setF] = useState({ current: '', next: '', confirm: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErr('') }

  const save = async (e) => {
    e.preventDefault()
    if (!isOAuthOnly && !f.current) return setErr('Nhập mật khẩu hiện tại')
    if (f.next.length < 6) return setErr('Mật khẩu mới cần ít nhất 6 ký tự')
    if (f.next !== f.confirm) return setErr('Mật khẩu nhập lại chưa khớp')
    if (f.next === f.current) return setErr('Mật khẩu mới cần khác mật khẩu hiện tại')
    setBusy(true)
    if (!isOAuthOnly) {
      // Kiểm tra mật khẩu hiện tại bằng cách đăng nhập lại
      const { error: e1 } = await supabase.auth.signInWithPassword({ email: user.email, password: f.current })
      if (e1) { setBusy(false); return setErr('Mật khẩu hiện tại không đúng') }
    }
    const { error } = await supabase.auth.updateUser({ password: f.next })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    setF({ current: '', next: '', confirm: '' })
    toast('Đã đổi mật khẩu')
  }

  return (
    <form className="panel-card stack" onSubmit={save} noValidate>
      <div>
        <h2 className="panel-title">{isOAuthOnly ? 'Tạo mật khẩu' : 'Đổi mật khẩu'}</h2>
        <p className="muted small">
          {isOAuthOnly ? 'Bạn đang đăng nhập bằng Google. Tạo mật khẩu để có thể đăng nhập bằng email.' : 'Để bảo mật, hãy dùng mật khẩu không trùng với các trang web khác.'}
        </p>
      </div>
      {!isOAuthOnly && (
        <div>
          <PasswordInput label="Mật khẩu hiện tại" value={f.current} onChange={set('current')} autoComplete="current-password" />
          <div className="auth-row"><Link to="/quen-mat-khau" className="link small">Quên mật khẩu hiện tại?</Link></div>
        </div>
      )}
      <PasswordInput label="Mật khẩu mới" value={f.next} onChange={set('next')} autoComplete="new-password" strength />
      <PasswordInput label="Nhập lại mật khẩu mới" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" />
      {err && <div className="alert alert-error" role="alert">{err}</div>}
      <div><button className="btn btn-primary" disabled={busy}>{busy ? 'Đang lưu' : isOAuthOnly ? 'Tạo mật khẩu' : 'Đổi mật khẩu'}</button></div>
    </form>
  )
}

export default function Account() {
  const { user, profile, loading, refreshProfile, signOut, isStaff } = useAuth()
  const { wish } = useSocial()
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'orders'
  const nav = useNavigate()

  if (loading) return <Spinner page />
  if (!user) return <Navigate to="/dang-nhap?next=/tai-khoan" replace />

  const name = profile?.full_name || user.email
  const logout = async () => { await signOut(); nav('/') }

  return (
    <div className="container page">
      <div className="acc">
        <aside className="acc-side">
          <div className="acc-user">
            <div className="avatar avatar-lg">{name.charAt(0).toUpperCase()}</div>
            <div className="acc-user-text">
              <b>{name}</b>
              <span className="muted small">{user.email}</span>
            </div>
          </div>
          <nav className="acc-nav" aria-label="Tài khoản">
            {TABS.map((t) => (
              <button key={t.key} className={tab === t.key ? 'is-active' : ''} onClick={() => setParams({ tab: t.key })}>{t.label}</button>
            ))}
            <Link to="/yeu-thich">Sản phẩm yêu thích{wish.size > 0 && <span className="acc-count">{wish.size}</span>}</Link>
            {isStaff && <Link to="/admin">Trang quản trị</Link>}
            <button className="acc-logout" onClick={logout}>Đăng xuất</button>
          </nav>
        </aside>
        <section className="acc-main">
          {tab === 'orders' && (
            <>
              <h1 className="acc-title">Đơn hàng của tôi</h1>
              <Orders user={user} />
            </>
          )}
          {tab === 'profile' && <Profile user={user} profile={profile} refreshProfile={refreshProfile} />}
          {tab === 'security' && <Security user={user} />}
        </section>
      </div>
    </div>
  )
}
