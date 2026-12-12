import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { vnd, dateTime } from '../lib/format'
import { ORDER_STATUS } from '../config'
import { Spinner, StatusBadge, Empty } from '../components/UI'
import { Ic, IconBtn, SearchBox, PageHead } from './ui'

const PAGE = 20
const DOT = { pending: '#fbb315', confirmed: '#257de0', shipping: '#6a4ce2', completed: '#0aac23', cancelled: '#dc3c3d' }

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
      .order('created_at', { ascending: false }).order('id', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1)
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

  const search = (val) => {
    const term = typeof val === 'string' ? val : q.trim()
    const next = new URLSearchParams(params)
    term ? next.set('q', term) : next.delete('q')
    setPage(0)
    setParams(next)
  }

  const quickStatus = async (id, s) => {
    const prev = rows.find((o) => o.id === id)?.status
    setRows((rs) => rs.map((o) => (o.id === id ? { ...o, status: s } : o)))
    const { error } = await supabase.from('orders').update({ status: s }).eq('id', id)
    if (error) { toast(errMsg(error), 'error'); load(); return }
    toast(`Đã chuyển sang "${ORDER_STATUS[s].label}"`)
    setCounts((c) => ({ ...c, [prev]: Math.max(0, (c[prev] || 0) - 1), [s]: (c[s] || 0) + 1 }))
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
      <PageHead title="Đơn hàng" sub={`${Object.values(counts).reduce((a, b) => a + b, 0)} đơn, ${counts.pending || 0} đơn chờ xác nhận`}>
        {can('orders.edit') && <Link to="/admin/don-hang/moi" className="btn btn-primary">{Ic.plus} Tạo đơn thủ công</Link>}
      </PageHead>

      <div className="seg-tabs">
        <button className={!status ? 'is-active' : ''} onClick={() => setStatus('')}>Tất cả<span>{Object.values(counts).reduce((a, b) => a + b, 0)}</span></button>
        {Object.entries(ORDER_STATUS).map(([k, s]) => (
          <button key={k} className={status === k ? 'is-active' : ''} onClick={() => setStatus(k)}>
            <i className="st-dot" style={{ background: DOT[k] }} />{s.label}<span>{counts[k] || 0}</span>
          </button>
        ))}
      </div>

      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} onSubmit={search} placeholder="Tìm theo mã đơn, tên khách, số điện thoại (Enter)" />
        {params.get('q') && <button className="btn btn-ghost" onClick={() => { setQ(''); search('') }}>Xóa tìm kiếm</button>}
      </div>

      {rows === null ? <Spinner /> : rows.length === 0 ? <Empty title="Không có đơn hàng" /> : (
        <div className="card table-wrap">
          <table className="table table-rich">
            <thead>
              <tr><th>Mã đơn</th><th>Khách hàng</th><th className="num">Tổng tiền</th><th>Thanh toán</th><th>Trạng thái</th><th>Ngày đặt</th><th /></tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td><Link to={`/admin/don-hang/${o.id}`} className="link"><b>{o.code}</b></Link></td>
                  <td><div className="cell-person"><span className="avatar-sm">{(o.customer_name || '?').trim().split(' ').pop()[0]}</span><span><b className="small">{o.customer_name}</b><span className="tiny muted">{o.phone}</span></span></div></td>
                  <td className="num"><b>{vnd(o.total)}</b></td>
                  <td><span className={`pay-tag ${o.payment_method === 'bank' ? 'bank' : ''}`}>{o.payment_method === 'bank' ? 'Chuyển khoản' : 'COD'}</span></td>
                  <td>
                    {can('orders.edit') ? (
                      <select aria-label={`Trạng thái đơn ${o.code}`} className={`status-select st-${o.status}`} value={o.status} onChange={(e) => quickStatus(o.id, e.target.value)}>
                        {Object.entries(ORDER_STATUS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                      </select>
                    ) : <StatusBadge status={o.status} />}
                  </td>
                  <td className="small muted nowrap">{dateTime(o.created_at)}</td>
                  <td>
                    <div className="row-actions">
                      <Link to={`/admin/don-hang/${o.id}`} className="ibtn" title={can('orders.edit') ? 'Sửa đơn' : 'Xem đơn'} aria-label={can('orders.edit') ? 'Sửa đơn' : 'Xem đơn'}>{can('orders.edit') ? Ic.edit : Ic.eye}</Link>
                      {can('orders.delete') && <IconBtn icon={Ic.trash} label="Xóa đơn" danger onClick={() => remove(o)} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <div className="pager">
          <button className="btn btn-ghost btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Trang trước</button>
          <span className="small">Trang {page + 1} / {pages}</span>
          <button className="btn btn-ghost btn-sm" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Trang sau</button>
        </div>
      )}
    </div>
  )
}
