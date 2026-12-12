import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { vnd, dateTime } from '../lib/format'
import { ORDER_STATUS, PAYMENT_METHODS } from '../config'
import { Spinner, Field, ProductImage, Modal, Empty } from '../components/UI'
import { Ic, IconBtn } from './ui'

const EMPTY = { customer_name: '', phone: '', address: '', note: '', payment_method: 'cod', status: 'confirmed', shipping_fee: 0, staff_note: '' }

function AddItemModal({ orderId, onClose, onAdded }) {
  const toast = useToast()
  const [q, setQ] = useState('')
  const [list, setList] = useState([])
  const [picked, setPicked] = useState(null)
  const [variantId, setVariantId] = useState('')
  const [qty, setQty] = useState(1)

  useEffect(() => {
    const t = setTimeout(() => {
      supabase.from('products').select('id, name, price, images, product_variants(id, color, size, stock)')
        .ilike('name', `%${q}%`).order('name').limit(10).then(({ data }) => setList(data || []))
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  const add = async () => {
    const v = picked.product_variants.find((x) => String(x.id) === String(variantId))
    if (!v) return toast('Chọn phân loại', 'error')
    const { error } = await supabase.from('order_items').insert({
      order_id: orderId, product_id: picked.id, variant_id: v.id, product_name: picked.name,
      image_url: picked.images?.[0] || null, color: v.color, size: v.size, price: picked.price, quantity: qty,
    })
    if (error) return toast(errMsg(error), 'error')
    toast('Đã thêm sản phẩm')
    onAdded()
    onClose()
  }

  return (
    <Modal title="Thêm sản phẩm vào đơn" onClose={onClose}>
      {!picked ? (
        <>
          <input autoFocus placeholder="Tìm sản phẩm..." value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="pick-list">
            {list.map((p) => (
              <button key={p.id} className="pick-item" onClick={() => { setPicked(p); setVariantId('') }}>
                <ProductImage src={p.images?.[0]} name={p.name} className="mini-thumb" />
                <span className="grow">{p.name}</span>
                <b>{vnd(p.price)}</b>
              </button>
            ))}
          </div>
        </>
      ) : (
        <div className="stack">
          <div className="row-between"><b>{picked.name}</b><button className="link-btn" onClick={() => setPicked(null)}>Đổi sản phẩm</button></div>
          <Field label="Phân loại (màu / size / tồn kho)">
            <select value={variantId} onChange={(e) => setVariantId(e.target.value)}>
              <option value="">-- Chọn --</option>
              {picked.product_variants.map((v) => (
                <option key={v.id} value={v.id} disabled={v.stock <= 0}>{v.color} / {v.size} — còn {v.stock}</option>
              ))}
            </select>
          </Field>
          <Field label="Số lượng"><input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} /></Field>
          <button className="btn btn-primary" onClick={add}>Thêm vào đơn</button>
        </div>
      )}
    </Modal>
  )
}

export default function OrderEdit() {
  const { id } = useParams()
  const isNew = id === 'moi'
  const { can, user } = useAuth()
  const editable = can('orders.edit')
  const toast = useToast()
  const nav = useNavigate()
  const [o, setO] = useState(isNew ? null : undefined)
  const [form, setForm] = useState(EMPTY)
  const [adding, setAdding] = useState(false)
  const [busy, setBusy] = useState(false)

  const load = async () => {
    const { data } = await supabase.from('orders').select('*, order_items(*), profiles:user_id(email)').eq('id', id).maybeSingle()
    setO(data)
    if (data) setForm({ ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, data[k] ?? EMPTY[k]])) })
  }
  useEffect(() => { if (!isNew) load() }, [id]) // eslint-disable-line

  if (o === undefined) return <Spinner />
  if (!isNew && !o) return <Empty title="Không tìm thấy đơn hàng"><Link className="btn btn-ghost" to="/admin/don-hang">← Danh sách đơn</Link></Empty>

  const set = (k) => (e) => setForm({ ...form, [k]: k === 'shipping_fee' ? Number(e.target.value) || 0 : e.target.value })

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    const payload = { ...form, updated_by: user.id }
    if (isNew) {
      const { data, error } = await supabase.from('orders').insert(payload).select('id').single()
      setBusy(false)
      if (error) return toast(errMsg(error), 'error')
      toast('Đã tạo đơn, hãy thêm sản phẩm')
      nav(`/admin/don-hang/${data.id}`, { replace: true })
      return
    }
    const { error } = await supabase.from('orders').update(payload).eq('id', o.id)
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    toast('Đã lưu đơn hàng')
    load()
  }

  const setQty = async (item, quantity) => {
    if (quantity < 1) return
    const { error } = await supabase.from('order_items').update({ quantity }).eq('id', item.id)
    if (error) return toast(errMsg(error), 'error')
    load()
  }

  const removeItem = async (item) => {
    if (!confirm(`Bỏ "${item.product_name}" khỏi đơn?`)) return
    const { error } = await supabase.from('order_items').delete().eq('id', item.id)
    if (error) return toast(errMsg(error), 'error')
    load()
  }

  const removeOrder = async () => {
    if (!confirm(`Xóa vĩnh viễn đơn ${o.code}?`)) return
    const { error } = await supabase.from('orders').delete().eq('id', o.id)
    if (error) return toast(errMsg(error), 'error')
    toast('Đã xóa đơn hàng')
    nav('/admin/don-hang')
  }

  return (
    <div>
      <Link to="/admin/don-hang" className="link small">← Danh sách đơn hàng</Link>
      <div className="admin-head">
        <h1 className="admin-title">{isNew ? 'Tạo đơn hàng thủ công' : `Đơn ${o.code}`}</h1>
        {!isNew && can('orders.delete') && <button className="btn btn-danger-ghost" onClick={removeOrder}>Xóa đơn</button>}
      </div>
      {!isNew && (
        <p className="muted small">
          Đặt lúc {dateTime(o.created_at)} · Cập nhật {dateTime(o.updated_at)}
          {o.profiles?.email && <> · Tài khoản: {o.profiles.email}</>}
        </p>
      )}

      <div className="checkout">
        <div className="stack">
          {!isNew && (
            <div className="card">
              <div className="row-between">
                <h3>Sản phẩm</h3>
                {editable && <button className="btn btn-ghost btn-sm" onClick={() => setAdding(true)}>{Ic.plus} Thêm sản phẩm</button>}
              </div>
              {o.order_items.length === 0 && <p className="muted">Chưa có sản phẩm.</p>}
              {o.order_items.map((i) => (
                <div className="mini-line" key={i.id}>
                  <ProductImage src={i.image_url} name={i.product_name} className="mini-thumb" />
                  <div className="grow">
                    <div>{i.product_name}</div>
                    <div className="tiny muted">{i.color} / {i.size} · {vnd(i.price)}</div>
                  </div>
                  {editable ? (
                    <input className="qty-mini" aria-label={`Số lượng ${i.product_name}`} type="number" min={1} defaultValue={i.quantity}
                      onBlur={(e) => Number(e.target.value) !== i.quantity && setQty(i, Number(e.target.value))} />
                  ) : <span>× {i.quantity}</span>}
                  <b className="w-amount">{vnd(i.price * i.quantity)}</b>
                  {editable && <IconBtn icon={Ic.trash} label="Bỏ sản phẩm khỏi đơn" danger onClick={() => removeItem(i)} />}
                </div>
              ))}
              <div className="row-between"><span>Tạm tính</span><span>{vnd(o.subtotal)}</span></div>
              <div className="row-between"><span>Phí giao hàng</span><span>{vnd(o.shipping_fee)}</span></div>
              {o.discount > 0 && <div className="row-between text-sale"><span>Giảm giá{o.coupon_code && ` (mã ${o.coupon_code})`}</span><span>−{vnd(o.discount)}</span></div>}
              <div className="row-between total"><span>Tổng</span><strong>{vnd(o.total)}</strong></div>
              <p className="tiny muted">Thêm / sửa / bỏ sản phẩm sẽ tự động cập nhật tồn kho và tổng tiền.</p>
            </div>
          )}
        </div>

        <form className="card stack" onSubmit={save}>
          <h3>Thông tin đơn</h3>
          <Field label="Trạng thái">
            <select value={form.status} onChange={set('status')} disabled={!editable}>
              {Object.entries(ORDER_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
            </select>
          </Field>
          <Field label="Tên khách hàng"><input required value={form.customer_name} onChange={set('customer_name')} disabled={!editable} /></Field>
          <Field label="Số điện thoại"><input required value={form.phone} onChange={set('phone')} disabled={!editable} /></Field>
          <Field label="Địa chỉ"><textarea required rows={2} value={form.address} onChange={set('address')} disabled={!editable} /></Field>
          <Field label="Ghi chú của khách"><textarea rows={2} value={form.note || ''} onChange={set('note')} disabled={!editable} /></Field>
          <Field label="Thanh toán">
            <select value={form.payment_method} onChange={set('payment_method')} disabled={!editable}>
              {Object.entries(PAYMENT_METHODS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <Field label="Phí giao hàng (đ)"><input type="number" min={0} value={form.shipping_fee} onChange={set('shipping_fee')} disabled={!editable} /></Field>
          <Field label="Ghi chú nội bộ (không hiển thị cho khách)"><textarea rows={2} value={form.staff_note || ''} onChange={set('staff_note')} disabled={!editable} /></Field>
          {editable && <button className="btn btn-primary" disabled={busy}>{isNew ? 'Tạo đơn' : 'Lưu thay đổi'}</button>}
        </form>
      </div>

      {adding && <AddItemModal orderId={o.id} onClose={() => setAdding(false)} onAdded={load} />}
    </div>
  )
}
