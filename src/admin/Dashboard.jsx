import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { vnd, dateTime } from '../lib/format'
import { Spinner, StatusBadge } from '../components/UI'

export default function Dashboard() {
  const { can, profile } = useAuth()
  const [data, setData] = useState(null)

  useEffect(() => {
    const load = async () => {
      const res = {}
      if (can('orders.view')) {
        const since = new Date()
        since.setDate(since.getDate() - 29)
        since.setHours(0, 0, 0, 0)
        const { data: orders } = await supabase.from('orders').select('id, code, customer_name, status, total, created_at')
          .gte('created_at', since.toISOString()).order('created_at', { ascending: false })
        const list = orders || []
        const today = new Date().toDateString()
        const valid = list.filter((o) => o.status !== 'cancelled')
        res.ordersToday = list.filter((o) => new Date(o.created_at).toDateString() === today).length
        res.revenue30 = valid.filter((o) => o.status === 'completed').reduce((s, o) => s + o.total, 0)
        res.pending = list.filter((o) => o.status === 'pending').length
        res.recent = list.slice(0, 8)
        // doanh thu 14 ngày (đơn không bị hủy)
        res.chart = Array.from({ length: 14 }, (_, i) => {
          const d = new Date()
          d.setDate(d.getDate() - (13 - i))
          const key = d.toDateString()
          return {
            label: `${d.getDate()}/${d.getMonth() + 1}`,
            value: valid.filter((o) => new Date(o.created_at).toDateString() === key).reduce((s, o) => s + o.total, 0),
          }
        })
      }
      if (can('inventory.manage') || can('products.manage')) {
        const { data: low } = await supabase.from('product_variants').select('id, color, size, stock, products(name)')
          .lt('stock', 5).order('stock').limit(10)
        res.lowStock = low || []
      }
      setData(res)
    }
    load()
  }, []) // eslint-disable-line

  if (!data) return <Spinner />
  const max = Math.max(1, ...(data.chart || []).map((c) => c.value))

  return (
    <div>
      <h1 className="admin-title">Xin chào, {profile?.full_name || 'bạn'} 👋</h1>

      {can('orders.view') && (
        <>
          <div className="stats">
            <div className="stat"><span>Đơn hôm nay</span><b>{data.ordersToday}</b></div>
            <div className="stat stat-warn"><span>Chờ xác nhận</span><b>{data.pending}</b><Link to="/admin/don-hang?status=pending" className="tiny link">Xử lý ngay →</Link></div>
            <div className="stat"><span>Doanh thu 30 ngày (đã hoàn thành)</span><b>{vnd(data.revenue30)}</b></div>
            {data.lowStock && <div className="stat"><span>Mẫu sắp hết hàng</span><b>{data.lowStock.length}</b></div>}
          </div>

          <div className="card">
            <h3>Giá trị đơn hàng 14 ngày gần nhất</h3>
            <div className="bars">
              {data.chart.map((c) => (
                <div className="bar-col" key={c.label} title={`${c.label}: ${vnd(c.value)}`}>
                  <div className="bar" style={{ height: `${(c.value / max) * 100}%` }} />
                  <span>{c.label}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      <div className="two-col">
        {can('orders.view') && (
          <div className="card">
            <div className="row-between"><h3>Đơn hàng mới</h3><Link to="/admin/don-hang" className="link small">Tất cả →</Link></div>
            <table className="table">
              <tbody>
                {data.recent.map((o) => (
                  <tr key={o.id}>
                    <td><Link className="link" to={`/admin/don-hang/${o.id}`}>{o.code}</Link><div className="tiny muted">{dateTime(o.created_at)}</div></td>
                    <td>{o.customer_name}</td>
                    <td>{vnd(o.total)}</td>
                    <td><StatusBadge status={o.status} /></td>
                  </tr>
                ))}
                {data.recent.length === 0 && <tr><td className="muted">Chưa có đơn hàng.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
        {data.lowStock && (
          <div className="card">
            <div className="row-between"><h3>Sắp hết hàng (&lt; 5)</h3><Link to="/admin/ton-kho" className="link small">Tồn kho →</Link></div>
            <table className="table">
              <tbody>
                {data.lowStock.map((v) => (
                  <tr key={v.id}>
                    <td>{v.products?.name}<div className="tiny muted">{v.color} / {v.size}</div></td>
                    <td><span className={`badge ${v.stock === 0 ? 'badge-red' : 'badge-amber'}`}>{v.stock}</span></td>
                  </tr>
                ))}
                {data.lowStock.length === 0 && <tr><td className="muted">Không có mẫu nào sắp hết.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
