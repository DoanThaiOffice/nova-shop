import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { vnd, dateTime } from '../lib/format'
import { Spinner, StatusBadge } from '../components/UI'
import { ORDER_STATUS } from '../config'
import { AreaChart, BarList, StatusBar, shortVnd } from './Charts'

const RANGES = [
  { days: 7, label: '7 ngày' },
  { days: 30, label: '30 ngày' },
  { days: 90, label: '90 ngày' },
]
const STATUS_COLOR = { pending: '#fbb315', confirmed: '#257de0', shipping: '#6a4ce2', completed: '#0aac23', cancelled: '#dc3c3d' }

const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}` }
const startOfDay = (offset) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - offset); return d }
const pct = (cur, prev) => (prev ? Math.round(((cur - prev) / prev) * 100) : null)

function Kpi({ label, value, delta, hint }) {
  return (
    <div className="kpi">
      <span className="kpi-label">{label}</span>
      <b className="kpi-value">{value}</b>
      <span className="kpi-foot">
        {delta !== null && delta !== undefined && (
          <span className={`kpi-delta ${delta > 0 ? 'up' : delta < 0 ? 'down' : ''}`}>
            {delta > 0 ? '▲' : delta < 0 ? '▼' : '•'} {Math.abs(delta)}%
          </span>
        )}
        <span className="muted">{hint}</span>
      </span>
    </div>
  )
}

export default function Dashboard() {
  const { can, profile } = useAuth()
  const [days, setDays] = useState(30)
  const [orders, setOrders] = useState(null)
  const [lowStock, setLowStock] = useState(null)
  const [newCustomers, setNewCustomers] = useState(null)
  const [pendingAll, setPendingAll] = useState(0)

  useEffect(() => {
    if (!can('orders.view')) { setOrders([]); return }
    setOrders(null)
    supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending')
      .then(({ count }) => setPendingAll(count ?? 0))
    supabase.from('orders')
      .select('id, code, customer_name, status, total, created_at, order_items(product_name, quantity, price, products(categories(name)))')
      .gte('created_at', startOfDay(days * 2 - 1).toISOString())
      .order('created_at', { ascending: false })
      .then(({ data }) => setOrders(data || []))
    if (can('customers.view')) {
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer')
        .gte('created_at', startOfDay(days - 1).toISOString())
        .then(({ count }) => setNewCustomers(count ?? 0))
    }
  }, [days]) // eslint-disable-line

  useEffect(() => {
    if (!(can('inventory.manage') || can('products.manage'))) return
    supabase.from('product_variants').select('id, color, size, stock, products(name)').lt('stock', 5).order('stock').limit(8)
      .then(({ data }) => setLowStock(data || []))
  }, []) // eslint-disable-line

  const s = useMemo(() => {
    if (!orders) return null
    const from = startOfDay(days - 1)
    const cur = orders.filter((o) => new Date(o.created_at) >= from)
    const prev = orders.filter((o) => new Date(o.created_at) < from)
    const valid = (list) => list.filter((o) => o.status !== 'cancelled')
    const sum = (list) => valid(list).reduce((a, o) => a + o.total, 0)
    const revenue = sum(cur)
    const prevRevenue = sum(prev)
    const count = valid(cur).length
    const prevCount = valid(prev).length

    const byDay = {}
    valid(cur).forEach((o) => {
      const k = dayKey(o.created_at)
      byDay[k] = byDay[k] || { value: 0, n: 0 }
      byDay[k].value += o.total
      byDay[k].n += 1
    })
    const series = Array.from({ length: days }, (_, i) => {
      const d = startOfDay(days - 1 - i)
      const v = byDay[dayKey(d)] || { value: 0, n: 0 }
      return {
        label: `${d.getDate()}/${d.getMonth() + 1}`,
        full: d.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' }),
        value: v.value,
        sub: `${v.n} đơn hàng`,
      }
    })

    const prod = {}
    const cat = {}
    valid(cur).forEach((o) => o.order_items.forEach((it) => {
      const rev = it.price * it.quantity
      prod[it.product_name] = prod[it.product_name] || { value: 0, qty: 0 }
      prod[it.product_name].value += rev
      prod[it.product_name].qty += it.quantity
      const c = it.products?.categories?.name || 'Khác'
      cat[c] = (cat[c] || 0) + rev
    }))
    const topProducts = Object.entries(prod).sort((a, b) => b[1].value - a[1].value).slice(0, 6)
      .map(([label, v]) => ({ label, value: v.value, sub: `Đã bán ${v.qty} sản phẩm` }))
    const byCategory = Object.entries(cat).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([label, value]) => ({ label, value }))

    const statusSegments = Object.entries(ORDER_STATUS).map(([key, st]) => ({
      key, label: st.label, color: STATUS_COLOR[key], value: cur.filter((o) => o.status === key).length,
    }))

    return {
      revenue, revenueDelta: pct(revenue, prevRevenue),
      count, countDelta: pct(count, prevCount),
      aov: count ? Math.round(revenue / count) : 0,
      aovDelta: pct(count ? revenue / count : 0, prevCount ? prevRevenue / prevCount : 0),
      series, topProducts, byCategory, statusSegments,
      recent: orders.slice(0, 6),
    }
  }, [orders, days])

  const hint = `so với ${days} ngày trước`

  return (
    <div>
      <div className="admin-head">
        <div>
          <h1 className="admin-title">Tổng quan</h1>
          <p className="muted small">Xin chào {profile?.full_name || 'bạn'}, đây là tình hình cửa hàng {days} ngày qua.</p>
        </div>
        {can('orders.view') && (
          <div className="seg" role="tablist" aria-label="Khoảng thời gian">
            {RANGES.map((r) => (
              <button key={r.days} role="tab" aria-selected={days === r.days} className={days === r.days ? 'is-active' : ''} onClick={() => setDays(r.days)}>{r.label}</button>
            ))}
          </div>
        )}
      </div>

      {can('orders.view') && (!s ? <Spinner /> : (
        <>
          <div className="kpis">
            <Kpi label="Doanh thu" value={vnd(s.revenue)} delta={s.revenueDelta} hint={hint} />
            <Kpi label="Đơn hàng" value={s.count} delta={s.countDelta} hint={hint} />
            <Kpi label="Giá trị trung bình mỗi đơn" value={vnd(s.aov)} delta={s.aovDelta} hint={hint} />
            {newCustomers !== null
              ? <Kpi label="Khách hàng mới" value={newCustomers} hint={`trong ${days} ngày`} />
              : <Kpi label="Đơn chờ xác nhận" value={pendingAll} hint="cần xử lý" />}
          </div>

          {pendingAll > 0 && (
            <Link to="/admin/don-hang?status=pending" className="notice">
              <span><b>{pendingAll} đơn hàng</b> đang chờ xác nhận</span>
              <span className="link-under">Xử lý ngay</span>
            </Link>
          )}

          <div className="dash-grid">
            <section className="panel dash-wide">
              <div className="panel-head">
                <h3>Doanh thu theo ngày</h3>
                <span className="muted small">Không tính đơn đã hủy</span>
              </div>
              <AreaChart data={s.series} valueLabel="Doanh thu" format={(v, full) => (full ? vnd(v) : shortVnd(v))} />
            </section>

            <section className="panel">
              <div className="panel-head"><h3>Trạng thái đơn hàng</h3></div>
              <StatusBar segments={s.statusSegments} />
            </section>

            <section className="panel">
              <div className="panel-head"><h3>Sản phẩm bán chạy</h3></div>
              <BarList data={s.topProducts} format={vnd} empty="Chưa có sản phẩm nào được bán" />
            </section>

            <section className="panel">
              <div className="panel-head"><h3>Doanh thu theo danh mục</h3></div>
              <BarList data={s.byCategory} format={vnd} />
            </section>

            {lowStock && (
              <section className="panel">
                <div className="panel-head">
                  <h3>Sắp hết hàng</h3>
                  <Link to="/admin/ton-kho" className="link-under small">Tồn kho</Link>
                </div>
                {lowStock.length === 0 ? <p className="muted small">Không có mẫu nào dưới 5 sản phẩm.</p> : (
                  <ul className="stock-list">
                    {lowStock.map((v) => (
                      <li key={v.id}>
                        <span className="grow">{v.products?.name}<span className="muted small"> · {v.color} / {v.size}</span></span>
                        <span className={`badge ${v.stock === 0 ? 'badge-red' : 'badge-amber'}`}>{v.stock === 0 ? 'Hết hàng' : `Còn ${v.stock}`}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
            <section className="panel dash-full">
              <div className="panel-head">
                <h3>Đơn hàng gần đây</h3>
                <Link to="/admin/don-hang" className="link-under small">Tất cả đơn hàng</Link>
              </div>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Ngày đặt</th><th>Trạng thái</th><th className="num">Tổng tiền</th></tr></thead>
                  <tbody>
                    {s.recent.map((o) => (
                      <tr key={o.id}>
                        <td><Link className="link" to={`/admin/don-hang/${o.id}`}>{o.code}</Link></td>
                        <td>{o.customer_name}</td>
                        <td className="muted">{dateTime(o.created_at)}</td>
                        <td><StatusBadge status={o.status} /></td>
                        <td className="num">{vnd(o.total)}</td>
                      </tr>
                    ))}
                    {s.recent.length === 0 && <tr><td colSpan={5} className="muted">Chưa có đơn hàng nào.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>

          </div>
        </>
      ))}

      {!can('orders.view') && lowStock && (
        <section className="panel">
          <div className="panel-head"><h3>Sắp hết hàng</h3><Link to="/admin/ton-kho" className="link-under small">Tồn kho</Link></div>
          <ul className="stock-list">
            {lowStock.map((v) => (
              <li key={v.id}>
                <span className="grow">{v.products?.name}<span className="muted small"> · {v.color} / {v.size}</span></span>
                <span className={`badge ${v.stock === 0 ? 'badge-red' : 'badge-amber'}`}>{v.stock === 0 ? 'Hết hàng' : `Còn ${v.stock}`}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
