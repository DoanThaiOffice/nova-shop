import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { dateOnly, vnd } from '../lib/format'
import { Spinner, Empty } from '../components/UI'

export default function Customers() {
  const { can } = useAuth()
  const [rows, setRows] = useState(null)
  const [stats, setStats] = useState({})
  const [q, setQ] = useState('')

  useEffect(() => {
    supabase.from('profiles').select('id, email, full_name, phone, address, created_at').eq('role', 'customer')
      .order('created_at', { ascending: false }).then(({ data }) => setRows(data || []))
    if (can('orders.view')) {
      supabase.from('orders').select('user_id, total, status').neq('status', 'cancelled').then(({ data }) => {
        const s = {}
        ;(data || []).forEach((o) => {
          if (!o.user_id) return
          s[o.user_id] = s[o.user_id] || { count: 0, total: 0 }
          s[o.user_id].count++
          s[o.user_id].total += o.total
        })
        setStats(s)
      })
    }
  }, []) // eslint-disable-line

  const shown = (rows || []).filter((c) => !q || `${c.full_name} ${c.email} ${c.phone || ''}`.toLowerCase().includes(q.toLowerCase()))

  return (
    <div>
      <div className="admin-head"><h1 className="admin-title">Khách hàng</h1><span className="muted">{rows?.length || 0} tài khoản</span></div>
      <div className="toolbar"><input placeholder="Tìm theo tên, email, số điện thoại..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {rows === null ? <Spinner /> : shown.length === 0 ? <Empty title="Chưa có khách hàng" /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Khách hàng</th><th>Điện thoại</th><th>Địa chỉ</th><th>Số đơn</th><th>Đã mua</th><th>Ngày tạo</th></tr></thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id}>
                  <td><b>{c.full_name || '—'}</b><div className="tiny muted">{c.email}</div></td>
                  <td>{c.phone || '—'}</td>
                  <td className="small">{c.address || '—'}</td>
                  <td>{stats[c.id]?.count ? <Link className="link" to={`/admin/don-hang?q=${encodeURIComponent(c.phone || c.full_name || '')}`}>{stats[c.id].count}</Link> : 0}</td>
                  <td>{vnd(stats[c.id]?.total || 0)}</td>
                  <td className="small">{dateOnly(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
