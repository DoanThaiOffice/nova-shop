import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { vnd, dateTime } from '../lib/format'
import { ORDER_STATUS } from '../config'
import { Spinner, StatusBadge, Empty } from '../components/UI'

const PAGE = 20

export default function Orders() {
  const { can } = useAuth()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') || ''
  const [q, setQ] = useState(params.get('q') || '')
  const [page, setPage] = useState(0)
  const [rows, setRows] = useState(null)
  const [count, setCount] = useState(0)
  const [counts, setCounts] = useState({})

  const load = async () => {
    setRows(null)
    let query = supabase.from('orders').select('id, code, customer_name, phone, status, total, created_at, payment_method', { count: 'exact' })
      .order('created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1)
    if (status) query = query.eq('status', status)
    const term = params.get('q')
    if (term) query = query.or(`code.ilike.%${term}%,customer_name.ilike.%${term}%,phone.ilike.%${term}%`)
    const { data, count: c, error } = await query
    if (error) toast(errMsg(error), 'error')
    setRows(data || [])
    setCount(c || 0)
  }

  useEffect(() => { load() }, [status, page, params.get('q')]) // eslint-disable-line

  useEffect(() => {
    Promise.all(Object.keys(ORDER_STATUS).map((s) =>
      supabase.from('orders').select('id', { count: 'exact', head: true }).eq('status', s).then(({ count: c }) => [s, c || 0])
    )).then((r) => setCounts(Object.fromEntries(r)))
  }, [rows === null]) // eslint-disable-line

  const setStatus = (s) => {
    const next = new URLSearchParams(params)
    s ? next.set('status', s) : next.delete('status')
    setPage(0)
    setParams(next)
  }

  const search = (e) => {
    e.preventDefault()
    const next = new URLSearchParams(params)
    q.trim() ? next.set('q', q.trim()) : next.delete('q')
    setPage(0)
    setParams(next)
  }

  const quickStatus = async (id, s) => {
    const { error } = await supabase.from('orders').update({ status: s }).eq('id', id)
    if (error) return toast(errMsg(error), 'error')
    toast('Đã cập nhật trạng thái')
    load()
  }

  const remove = async (o) => {
    if (!confirm(`Xóa vĩnh viễn đơn ${o.code}? Không thể hoàn tác.`)) return
    const { error } = await supabase.from('orders').delete().eq('id', o.id)
    if (error) return toast(errMsg(error), 'error')
    toast('Đã xóa đơn hàng')
    load()
  }

  const pages = Math.ceil(count / PAGE)

  return (
    <div>
      <div className="admin-head">
        <h1 className="admin-title">Đơn hàng</h1>
        {can('orders.edit') && <Link to="/admin/don-hang/moi" className="btn btn-primary">+ Tạo đơn thủ công</Link>}
      </div>

      <div className="chips">
        <button className={`chip ${!status ? 'active' : ''}`} onClick={() => setStatus('')}>Tất cả</button>
        {Object.entries(ORDER_STATUS).map(([k, s]) => (
          <button key={k} className={`chip ${status === k ? 'active' : ''}`} onClick={() => setStatus(k)}>
            {s.label} {counts[k] ? <span className="chip-count">{counts[k]}</span> : null}
          </button>
        ))}
      </div>

      <form className="toolbar" onSubmit={search}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo mã đơn, tên khách, số điện thoại..." />
        <button className="btn btn-dark">Tìm</button>
      </form>

      {rows === null ? <Spinner /> : rows.length === 0 ? <Empty title="Không có đơn hàng" /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead>
              <tr><th>Mã đơn</th><th>Khách hàng</th><th>Tổng tiền</th><th>Thanh toán</th><th>Trạng thái</th><th>Ngày đặt</th><th /></tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td><Link to={`/admin/don-hang/${o.id}`} className="link"><b>{o.code}</b></Link></td>
                  <td>{o.customer_name}<div className="tiny muted">{o.phone}</div></td>
                  <td>{vnd(o.total)}</td>
                  <td className="small">{o.payment_method === 'bank' ? 'Chuyển khoản' : 'COD'}</td>
                  <td>
                    {can('orders.edit') ? (
                      <select className={`status-select st-${o.status}`} value={o.status} onChange={(e) => quickStatus(o.id, e.target.value)}>
                        {Object.entries(ORDER_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                      </select>
                    ) : <StatusBadge status={o.status} />}
                  </td>
                  <td className="small">{dateTime(o.created_at)}</td>
                  <td className="nowrap">
                    <Link to={`/admin/don-hang/${o.id}`} className="btn btn-ghost btn-sm">{can('orders.edit') ? 'Sửa' : 'Xem'}</Link>
                    {can('orders.delete') && <button className="btn btn-danger-ghost btn-sm" onClick={() => remove(o)}>Xóa</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="pager">
          <button className="btn btn-ghost btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>← Trước</button>
          <span className="small">Trang {page + 1} / {pages}</span>
          <button className="btn btn-ghost btn-sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Sau →</button>
        </div>
      )}
    </div>
  )
}
