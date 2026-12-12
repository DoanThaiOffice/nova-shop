import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useCart } from '../lib/cart'
import { useToast } from '../lib/toast'
import { vnd } from '../lib/format'
import { SHOP, PAYMENT_METHODS } from '../config'
import { Field, ProductImage, Empty, Spinner } from '../components/UI'

// Danh sách 34 tỉnh/thành và phường/xã (sau sắp xếp 07/2025), tải khi cần
let unitsCache = null
function useUnits() {
  const [units, setUnits] = useState(unitsCache)
  useEffect(() => {
    if (unitsCache) return
    fetch(`${import.meta.env.BASE_URL}vn-units.json`).then((r) => r.json()).then((d) => { unitsCache = d; setUnits(d) }).catch(() => setUnits([]))
  }, [])
  return units
}

const norm = (s = '') => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')

function WardPicker({ wards, value, onChange, disabled }) {
  const [q, setQ] = useState(value || '')
  const [open, setOpen] = useState(false)
  useEffect(() => { setQ(value || '') }, [value])
  const list = useMemo(() => {
    const k = norm(q)
    return (k && k !== norm(value || '') ? wards.filter((w) => norm(w).includes(k)) : wards).slice(0, 60)
  }, [q, wards, value])
  return (
    <div className="combo">
      <input value={q} disabled={disabled} placeholder={disabled ? 'Chọn tỉnh/thành trước' : 'Gõ để tìm phường/xã'}
        onChange={(e) => { setQ(e.target.value); setOpen(true); if (value) onChange('') }}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        role="combobox" aria-expanded={open} aria-autocomplete="list" required />
      {open && !disabled && (
        <ul className="combo-list" role="listbox">
          {list.length === 0 && <li className="combo-empty">Không tìm thấy phường/xã</li>}
          {list.map((w) => (
            <li key={w} role="option" aria-selected={w === value} onMouseDown={(e) => { e.preventDefault(); onChange(w); setQ(w); setOpen(false) }}>{w}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function Checkout() {
  const { user, profile, loading } = useAuth()
  const { items, subtotal, clear, refresh } = useCart()
  const toast = useToast()
  const nav = useNavigate()
  const units = useUnits()
  const [form, setForm] = useState({ name: '', phone: '', province: '', ward: '', address: '', note: '', payment: 'cod' })
  const [couponInput, setCouponInput] = useState('')
  const [coupon, setCoupon] = useState(null)
  const [couponBusy, setCouponBusy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)

  useEffect(() => {
    if (profile) setForm((f) => ({
      ...f,
      name: f.name || profile.full_name || '', phone: f.phone || profile.phone || '',
      address: f.address || profile.address || '', province: f.province || profile.province || '', ward: f.ward || profile.ward || '',
    }))
  }, [profile])

  // Lấy giá và tồn kho mới nhất trước khi khách đặt
  useEffect(() => { refresh().then((c) => { if (c.length) toast(`Giỏ hàng đã cập nhật: ${c.join('; ')}`) }) }, []) // eslint-disable-line

  const ship = subtotal >= SHOP.freeShipFrom ? 0 : SHOP.shippingFee
  const wards = useMemo(() => units?.find((p) => p.n === form.province)?.w || [], [units, form.province])

  // Kiểm tra lại mã khi giỏ thay đổi
  useEffect(() => {
    if (!coupon) return
    supabase.rpc('check_coupon', { p_code: coupon.code, p_subtotal: subtotal }).then(({ data, error }) => {
      if (error) { setCoupon(null); toast(`Mã ${coupon.code} không còn áp dụng: ${errMsg(error)}`, 'error') } else setCoupon(data)
    })
  }, [subtotal]) // eslint-disable-line

  if (loading) return <Spinner page />

  if (done)
    return (
      <div className="container page">
        <div className="card success-card">
          <div className="success-icon">✓</div>
          <h1>Đặt hàng thành công</h1>
          <p>Mã đơn hàng <b>{done.code}</b>, tổng thanh toán <b>{vnd(done.total)}</b>.</p>
          <p className="muted">Cửa hàng sẽ gọi xác nhận trong thời gian sớm nhất.</p>
          <div className="row-gap center">
            <Link to={`/don-hang/${done.id}`} className="btn btn-primary">Xem đơn hàng</Link>
            <Link to="/san-pham" className="btn btn-ghost">Tiếp tục mua sắm</Link>
          </div>
        </div>
      </div>
    )

  if (!user)
    return (
      <div className="container page">
        <Empty title="Đăng nhập để đặt hàng">
          <p className="muted">Giỏ hàng của bạn vẫn được giữ nguyên sau khi đăng nhập.</p>
          <div className="row-gap">
            <Link to="/dang-nhap?next=/thanh-toan" className="btn btn-primary">Đăng nhập</Link>
            <Link to="/dang-ky?next=/thanh-toan" className="btn btn-ghost">Tạo tài khoản</Link>
          </div>
        </Empty>
      </div>
    )

  if (items.length === 0)
    return (
      <div className="container page">
        <Empty title="Giỏ hàng trống"><Link to="/san-pham" className="btn btn-primary">Mua sắm ngay</Link></Empty>
      </div>
    )

  const discount = coupon?.discount || 0
  const total = Math.max(subtotal + ship - discount, 0)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const applyCoupon = async (e) => {
    e?.preventDefault()
    if (!couponInput.trim()) return
    setCouponBusy(true)
    const { data, error } = await supabase.rpc('check_coupon', { p_code: couponInput.trim(), p_subtotal: subtotal })
    setCouponBusy(false)
    if (error) return toast(errMsg(error), 'error')
    setCoupon(data)
    setCouponInput('')
    toast(`Đã áp dụng mã ${data.code}`)
  }

  const submit = async (e) => {
    e.preventDefault()
    const phone = form.phone.replace(/[\s.]/g, '')
    if (!/^0\d{9}$/.test(phone)) return toast('Số điện thoại cần đủ 10 số và bắt đầu bằng 0', 'error')
    if (!form.province || !form.ward) return toast('Chọn tỉnh/thành và phường/xã', 'error')
    setBusy(true)
    const { data, error } = await supabase.rpc('place_order', {
      p_items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
      p_name: form.name, p_phone: phone, p_address: form.address, p_note: form.note, p_payment: form.payment,
      p_coupon: coupon?.code || null, p_province: form.province, p_ward: form.ward,
    })
    setBusy(false)
    if (error) {
      toast(errMsg(error), 'error')
      // Có thể giá hoặc tồn kho vừa thay đổi: cập nhật lại giỏ cho khách thấy
      refresh().then((c) => { if (c.length) toast(`Giỏ hàng đã cập nhật: ${c.join('; ')}`) })
      return
    }
    clear()
    setDone(data)
    window.scrollTo(0, 0)
  }

  return (
    <div className="container page">
      <h1>Thanh toán</h1>
      <form className="checkout" onSubmit={submit}>
        <div className="stack">
          <div className="card">
            <h3>Thông tin giao hàng</h3>
            <div className="form-grid">
              <Field label="Họ và tên"><input required value={form.name} onChange={set('name')} autoComplete="name" /></Field>
              <Field label="Số điện thoại"><input required value={form.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" /></Field>
            </div>
            <div className="form-grid">
              <Field label="Tỉnh / Thành phố">
                <select required value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value, ward: '' })} disabled={!units}>
                  <option value="">{units ? 'Chọn tỉnh/thành' : 'Đang tải...'}</option>
                  {(units || []).map((p) => <option key={p.c} value={p.n}>{p.n}</option>)}
                </select>
              </Field>
              <Field label="Phường / Xã">
                <WardPicker wards={wards} value={form.ward} disabled={!form.province} onChange={(ward) => setForm((f) => ({ ...f, ward }))} />
              </Field>
            </div>
            <Field label="Số nhà, tên đường">
              <input required value={form.address} onChange={set('address')} placeholder="VD: 12 Nguyễn Huệ" autoComplete="street-address" />
            </Field>
            <Field label="Ghi chú cho cửa hàng"><textarea rows={2} value={form.note} onChange={set('note')} placeholder="VD: giao giờ hành chính" /></Field>
          </div>

          <div className="card">
            <h3>Phương thức thanh toán</h3>
            {Object.entries(PAYMENT_METHODS).map(([k, label]) => (
              <label key={k} className={`radio-card ${form.payment === k ? 'active' : ''}`}>
                <input type="radio" name="pay" value={k} checked={form.payment === k} onChange={set('payment')} />
                <span>{label}</span>
              </label>
            ))}
            {form.payment === 'bank' && <p className="muted small">Sau khi đặt hàng, nhân viên sẽ gửi thông tin chuyển khoản kèm mã đơn.</p>}
          </div>
        </div>

        <aside className="card summary">
          <h3>Đơn hàng ({items.length})</h3>
          {items.map((i) => (
            <div key={i.variant_id} className="mini-line">
              <ProductImage src={i.image} name={i.name} className="mini-thumb" w={160} />
              <div className="grow">
                <div className="small">{i.name}</div>
                <div className="muted small">{i.color} / {i.size} × {i.quantity}</div>
              </div>
              <span className="small">{vnd(i.price * i.quantity)}</span>
            </div>
          ))}

          <div className="coupon">
            {coupon ? (
              <div className="coupon-applied">
                <div><code className="code-pill">{coupon.code}</code><div className="tiny muted">{coupon.description}</div></div>
                <button type="button" className="link-btn small" onClick={() => setCoupon(null)}>Bỏ mã</button>
              </div>
            ) : (
              <div className="coupon-row">
                <input value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} placeholder="Nhập mã giảm giá" aria-label="Mã giảm giá"
                  onKeyDown={(e) => { if (e.key === 'Enter') applyCoupon(e) }} />
                <button type="button" className="btn btn-dark" onClick={applyCoupon} disabled={couponBusy || !couponInput.trim()}>Áp dụng</button>
              </div>
            )}
          </div>

          <div className="row-between"><span>Tạm tính</span><span>{vnd(subtotal)}</span></div>
          <div className="row-between"><span>Phí giao hàng</span><span>{ship ? vnd(ship) : 'Miễn phí'}</span></div>
          {discount > 0 && <div className="row-between text-sale"><span>Giảm giá</span><span>−{vnd(discount)}</span></div>}
          <div className="row-between total"><span>Tổng thanh toán</span><strong>{vnd(total)}</strong></div>
          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Đang đặt hàng...' : 'Đặt hàng'}</button>
          <button type="button" className="btn btn-ghost btn-block" onClick={() => nav('/gio-hang')}>Quay lại giỏ hàng</button>
        </aside>
      </form>
    </div>
  )
}
