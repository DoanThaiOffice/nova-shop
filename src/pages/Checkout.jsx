import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useCart } from '../lib/cart'
import { useToast } from '../lib/toast'
import { vnd } from '../lib/format'
import { SHOP, PAYMENT_METHODS } from '../config'
import { Field, ProductImage, Empty, Spinner } from '../components/UI'

export default function Checkout() {
  const { user, profile, loading } = useAuth()
  const { items, subtotal, clear } = useCart()
  const toast = useToast()
  const nav = useNavigate()
  const [form, setForm] = useState({ name: '', phone: '', address: '', note: '', payment: 'cod' })
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)

  useEffect(() => {
    if (profile) setForm((f) => ({ ...f, name: f.name || profile.full_name || '', phone: f.phone || profile.phone || '', address: f.address || profile.address || '' }))
  }, [profile])

  if (loading) return <Spinner page />

  if (done)
    return (
      <div className="container section">
        <div className="card success-card">
          <div className="success-icon">✓</div>
          <h1>Đặt hàng thành công!</h1>
          <p>Mã đơn hàng: <b>{done.code}</b> · Tổng: <b>{vnd(done.total)}</b></p>
          <p className="muted">Chúng tôi sẽ gọi xác nhận trong thời gian sớm nhất.</p>
          <div className="row-gap center">
            <Link to={`/don-hang/${done.id}`} className="btn btn-primary">Xem đơn hàng</Link>
            <Link to="/san-pham" className="btn btn-ghost">Tiếp tục mua sắm</Link>
          </div>
        </div>
      </div>
    )

  if (!user)
    return (
      <div className="container section">
        <Empty title="Bạn cần đăng nhập để đặt hàng">
          <div className="row-gap">
            <Link to="/dang-nhap?next=/thanh-toan" className="btn btn-primary">Đăng nhập</Link>
            <Link to="/dang-ky?next=/thanh-toan" className="btn btn-ghost">Tạo tài khoản</Link>
          </div>
        </Empty>
      </div>
    )

  if (items.length === 0)
    return (
      <div className="container section">
        <Empty title="Giỏ hàng trống"><Link to="/san-pham" className="btn btn-primary">Mua sắm ngay</Link></Empty>
      </div>
    )

  const ship = subtotal >= SHOP.freeShipFrom ? 0 : SHOP.shippingFee
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    if (!/^0\d{9}$/.test(form.phone.replace(/\s/g, ''))) return toast('Số điện thoại không hợp lệ (10 số, bắt đầu bằng 0)', 'error')
    setBusy(true)
    const { data, error } = await supabase.rpc('place_order', {
      p_items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
      p_name: form.name,
      p_phone: form.phone.replace(/\s/g, ''),
      p_address: form.address,
      p_note: form.note,
      p_payment: form.payment,
    })
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    // lưu lại thông tin giao hàng cho lần sau
    if (!profile?.phone || !profile?.address) {
      supabase.from('profiles').update({ phone: profile?.phone || form.phone, address: profile?.address || form.address }).eq('id', user.id).then(() => {})
    }
    clear()
    setDone(data)
    window.scrollTo(0, 0)
  }

  return (
    <div className="container section">
      <h1>Thanh toán</h1>
      <form className="checkout" onSubmit={submit}>
        <div className="card">
          <h3>Thông tin giao hàng</h3>
          <div className="form-grid">
            <Field label="Họ và tên *"><input required value={form.name} onChange={set('name')} /></Field>
            <Field label="Số điện thoại *"><input required value={form.phone} onChange={set('phone')} inputMode="tel" /></Field>
          </div>
          <Field label="Địa chỉ nhận hàng *">
            <input required value={form.address} onChange={set('address')} placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành" />
          </Field>
          <Field label="Ghi chú"><textarea rows={3} value={form.note} onChange={set('note')} placeholder="Ví dụ: giao giờ hành chính" /></Field>

          <h3>Phương thức thanh toán</h3>
          {Object.entries(PAYMENT_METHODS).map(([k, label]) => (
            <label key={k} className={`radio-card ${form.payment === k ? 'active' : ''}`}>
              <input type="radio" name="pay" value={k} checked={form.payment === k} onChange={set('payment')} />
              <span>{label}</span>
            </label>
          ))}
          {form.payment === 'bank' && (
            <p className="muted small">Sau khi đặt hàng, nhân viên sẽ liên hệ gửi thông tin chuyển khoản kèm mã đơn.</p>
          )}
        </div>

        <aside className="card summary">
          <h3>Đơn hàng ({items.length})</h3>
          {items.map((i) => (
            <div key={i.variant_id} className="mini-line">
              <ProductImage src={i.image} name={i.name} className="mini-thumb" />
              <div className="grow">
                <div className="small">{i.name}</div>
                <div className="muted small">{i.color} / {i.size} × {i.quantity}</div>
              </div>
              <span className="small">{vnd(i.price * i.quantity)}</span>
            </div>
          ))}
          <div className="row-between"><span>Tạm tính</span><span>{vnd(subtotal)}</span></div>
          <div className="row-between"><span>Phí giao hàng</span><span>{ship ? vnd(ship) : 'Miễn phí'}</span></div>
          <div className="row-between total"><span>Tổng thanh toán</span><strong>{vnd(subtotal + ship)}</strong></div>
          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Đang đặt hàng...' : 'Đặt hàng'}</button>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => nav('/gio-hang')}>Quay lại giỏ hàng</button>
        </aside>
      </form>
    </div>
  )
}
