import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useToast } from '../lib/toast'
import { useCart } from '../lib/cart'
import { vnd } from '../lib/format'
import { ProductImage, QtyInput, Empty } from '../components/UI'
import { SHOP } from '../config'

export default function Cart() {
  const { items, update, remove, subtotal, refresh } = useCart()
  const toast = useToast()
  useEffect(() => { refresh().then((c) => { if (c.length) toast(`Giỏ hàng đã cập nhật: ${c.join('; ')}`) }) }, []) // eslint-disable-line
  const nav = useNavigate()
  const ship = subtotal >= SHOP.freeShipFrom ? 0 : SHOP.shippingFee

  if (items.length === 0)
    return (
      <div className="container section">
        <Empty title="Giỏ hàng của bạn đang trống">
          <Link to="/san-pham" className="btn btn-primary">Tiếp tục mua sắm</Link>
        </Empty>
      </div>
    )

  return (
    <div className="container section">
      <h1>Giỏ hàng</h1>
      <div className="checkout">
        <div className="card">
          {items.map((i) => (
            <div className="cart-line big" key={i.variant_id}>
              <ProductImage src={i.image} name={i.name} className="cart-thumb" />
              <div className="cart-line-info">
                <Link to={`/san-pham/${i.slug}`} className="cart-line-name">{i.name}</Link>
                <div className="muted small">{i.color} / {i.size} · {vnd(i.price)}</div>
                <div className="cart-line-row">
                  <QtyInput value={i.quantity} max={i.stock} onChange={(v) => update(i.variant_id, v)} />
                  <strong>{vnd(i.price * i.quantity)}</strong>
                </div>
              </div>
              <button className="link-btn small" onClick={() => remove(i.variant_id)}>Xóa</button>
            </div>
          ))}
        </div>
        <aside className="card summary">
          <h3>Tóm tắt</h3>
          <div className="row-between"><span>Tạm tính</span><span>{vnd(subtotal)}</span></div>
          <div className="row-between"><span>Phí giao hàng</span><span>{ship ? vnd(ship) : 'Miễn phí'}</span></div>
          <div className="row-between total"><span>Tổng</span><strong>{vnd(subtotal + ship)}</strong></div>
          <button className="btn btn-primary btn-block btn-lg" onClick={() => nav('/thanh-toan')}>Tiến hành đặt hàng</button>
        </aside>
      </div>
    </div>
  )
}
