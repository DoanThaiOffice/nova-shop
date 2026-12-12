import { useEffect, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { vnd, dateTime } from '../lib/format'
import { Spinner, StatusBadge, Field, Empty } from '../components/UI'

export default function Account() {
  const { user, profile, loading, refreshProfile, signOut, isStaff } = useAuth()
  const [tab, setTab] = useState('orders')
  const [orders, setOrders] = useState(null)
  const [form, setForm] = useState({ full_name: '', phone: '', address: '' })
  const [pw, setPw] = useState('')
  const toast = useToast()
  const nav = useNavigate()

  useEffect(() => {
    if (!user) return
    supabase.from('orders').select('id, code, status, total, created_at, order_items(id)')
      .eq('user_id', user.id).order('created_at', { ascending: false })
      .then(({ data }) => setOrders(data || []))
  }, [user])

  useEffect(() => {
    if (profile) setForm({ full_name: profile.full_name || '', phone: profile.phone || '', address: profile.address || '' })
  }, [profile])

  if (loading) return <Spinner page />
  if (!user) return <Navigate to="/dang-nhap" replace />

  const saveProfile = async (e) => {
    e.preventDefault()
    const { error } = await supabase.from('profiles').update(form).eq('id', user.id)
    if (error) return toast(errMsg(error), 'error')
    refreshProfile()
    toast('Đã lưu thông tin')
  }

  const changePw = async (e) => {
    e.preventDefault()
    if (pw.length < 6) return toast('Mật khẩu phải có ít nhất 6 ký tự', 'error')
    const { error } = await supabase.auth.updateUser({ password: pw })
    if (error) return toast(errMsg(error), 'error')
    setPw('')
    toast('Đã đổi mật khẩu')
  }

  const logout = async () => {
    await signOut()
    nav('/')
  }

  return (
    <div className="container section">
      <div className="account-head">
        <div>
          <h1>Xin chào, {profile?.full_name || user.email}</h1>
          <p className="muted">{user.email}</p>
        </div>
        <div className="row-gap">
          {isStaff && <Link to="/admin" className="btn btn-dark">Vào trang quản trị</Link>}
          <button className="btn btn-ghost" onClick={logout}>Đăng xuất</button>
        </div>
      </div>

      <div className="tabs">
        <button className={tab === 'orders' ? 'active' : ''} onClick={() => setTab('orders')}>Đơn hàng của tôi</button>
        <button className={tab === 'profile' ? 'active' : ''} onClick={() => setTab('profile')}>Thông tin cá nhân</button>
      </div>

      {tab === 'orders' && (
        orders === null ? <Spinner /> : orders.length === 0 ? (
          <Empty title="Bạn chưa có đơn hàng nào"><Link to="/san-pham" className="btn btn-primary">Mua sắm ngay</Link></Empty>
        ) : (
          <div className="card table-wrap">
            <table className="table">
              <thead><tr><th>Mã đơn</th><th>Ngày đặt</th><th>Số SP</th><th>Tổng tiền</th><th>Trạng thái</th><th /></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td><b>{o.code}</b></td>
                    <td>{dateTime(o.created_at)}</td>
                    <td>{o.order_items.length}</td>
                    <td>{vnd(o.total)}</td>
                    <td><StatusBadge status={o.status} /></td>
                    <td><Link to={`/don-hang/${o.id}`} className="link">Chi tiết</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {tab === 'profile' && (
        <div className="two-col">
          <form className="card stack" onSubmit={saveProfile}>
            <h3>Thông tin giao hàng mặc định</h3>
            <Field label="Họ và tên"><input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Field>
            <Field label="Số điện thoại"><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="Địa chỉ"><textarea rows={3} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
            <button className="btn btn-primary">Lưu thông tin</button>
          </form>
          <form className="card stack" onSubmit={changePw}>
            <h3>Đổi mật khẩu</h3>
            <Field label="Mật khẩu mới"><input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
            <button className="btn btn-dark">Đổi mật khẩu</button>
          </form>
        </div>
      )}
    </div>
  )
}
