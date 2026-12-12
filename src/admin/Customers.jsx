import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { dateOnly, vnd } from '../lib/format'
import { Spinner, Empty } from '../components/UI'
import { SearchBox, PageHead } from './ui'

export default function Customers() {
  const { can } = useAuth()
  const [rows, setRows] = useState(null)
  const [stats, setStats] = useState({})
  const [q, setQ] = useState('')

  useEffect(() => {
    supabase.from('profiles').select('id, email, full_name, phone, address, created_at').eq('role', 'customer')
      .order('created_at', { ascending: false }).order('id').then(({ data }) => setRows(data || []))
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
      <PageHead title="Khách hàng" sub={rows ? `${rows.length} tài khoản, ${Object.keys(stats).length} người đã mua hàng` : null} />
      <div className="toolbar"><SearchBox placeholder="Tìm theo tên, email, số điện thoại" value={q} onChange={setQ} /></div>
      {rows === null ? <Spinner /> : shown.length === 0 ? <Empty title="Chưa có khách hàng" /> : (
        <div className="card table-wrap">
          <table className="table table-rich">
            <thead><tr><th>Khách hàng</th><th>Điện thoại</th><th>Địa chỉ</th><th className="num">Số đơn</th><th className="num">Đã mua</th><th>Ngày tạo</th></tr></thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id}>
                  <td><div className="cell-person"><span className="avatar-sm">{(c.full_name || c.email || '?').trim().split(' ').pop()[0]}</span><span><b className="small">{c.full_name || 'Chưa đặt tên'}</b><span className="tiny muted">{c.email}</span></span></div></td>
                  <td className="small">{c.phone || <span className="muted">Chưa có</span>}</td>
                  <td className="small"><span className="cell-clip" title={c.address || ''}>{c.address || <span className="muted">Chưa có</span>}</span></td>
                  <td className="num">{stats[c.id]?.count ? <Link className="link" to={`/admin/don-hang?q=${encodeURIComponent(c.phone || c.full_name || '')}`}>{stats[c.id].count}</Link> : <span className="muted">0</span>}</td>
                  <td className="num">{stats[c.id]?.total ? <b>{vnd(stats[c.id].total)}</b> : <span className="muted">0đ</span>}</td>
                  <td className="small muted nowrap">{dateOnly(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
