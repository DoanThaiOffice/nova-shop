import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useToast } from '../lib/toast'
import { vnd, dateTime } from '../lib/format'
import { Spinner, StatusBadge, ProductImage, Empty } from '../components/UI'
import { ORDER_STATUS, PAYMENT_METHODS } from '../config'

const STEPS = ['pending', 'confirmed', 'shipping', 'completed']

export default function MyOrder() {
  const { id } = useParams()
  const [o, setO] = useState(undefined)
  const toast = useToast()

  const load = () =>
    supabase.from('orders').select('*, order_items(*, products(slug))').eq('id', id).maybeSingle()
      .then(({ data }) => setO(data))
  useEffect(() => { load() }, [id]) // eslint-disable-line

  if (o === undefined) return <Spinner page />
  if (!o) return <Empty title="Không tìm thấy đơn hàng"><Link to="/tai-khoan" className="btn btn-ghost">Về tài khoản</Link></Empty>

  const cancel = async () => {
    if (!confirm('Bạn chắc chắn muốn hủy đơn hàng này?')) return
    const { error } = await supabase.rpc('cancel_my_order', { p_order_id: o.id })
    if (error) return toast(errMsg(error), 'error')
    toast('Đã hủy đơn hàng')
    load()
  }

  const stepIdx = STEPS.indexOf(o.status)

  return (
    <div className="container section narrow">
      <Link to="/tai-khoan" className="link small">← Đơn hàng của tôi</Link>
      <div className="row-between wrap">
        <h1>Đơn hàng {o.code}</h1>
        <StatusBadge status={o.status} />
      </div>
      <p className="muted">Đặt lúc {dateTime(o.created_at)}</p>

      {o.status !== 'cancelled' && (
        <div className="steps">
          {STEPS.map((s, i) => (
            <div key={s} className={`step ${i <= stepIdx ? 'done' : ''}`}>
              <span className="step-dot">{i < stepIdx ? '✓' : i + 1}</span>
              <span>{ORDER_STATUS[s].label}</span>
            </div>
          ))}
        </div>
      )}

      <div className="card">
        {o.order_items.map((i) => (
          <div className="mini-line" key={i.id}>
            <ProductImage src={i.image_url} name={i.product_name} className="mini-thumb" />
            <div className="grow">
              {i.products?.slug ? <Link className="link-plain" to={`/san-pham/${i.products.slug}`}>{i.product_name}</Link> : i.product_name}
              <div className="muted small">{i.color} / {i.size} × {i.quantity}</div>
            </div>
            <span>{vnd(i.price * i.quantity)}</span>
          </div>
        ))}
        <div className="row-between"><span>Tạm tính</span><span>{vnd(o.subtotal)}</span></div>
        <div className="row-between"><span>Phí giao hàng</span><span>{o.shipping_fee ? vnd(o.shipping_fee) : 'Miễn phí'}</span></div>
        {o.discount > 0 && <div className="row-between text-sale"><span>Giảm giá{o.coupon_code && ` (${o.coupon_code})`}</span><span>−{vnd(o.discount)}</span></div>}
        <div className="row-between total"><span>Tổng</span><strong>{vnd(o.total)}</strong></div>
      </div>

      <div className="card">
        <h3>Thông tin nhận hàng</h3>
        <p><b>{o.customer_name}</b> · {o.phone}</p>
        <p>{o.address}</p>
        {o.note && <p className="muted">Ghi chú: {o.note}</p>}
        <p className="muted">Thanh toán: {PAYMENT_METHODS[o.payment_method] || o.payment_method}</p>
      </div>

      {o.status === 'pending' && <button className="btn btn-danger-ghost" onClick={cancel}>Hủy đơn hàng</button>}
    </div>
  )
}
