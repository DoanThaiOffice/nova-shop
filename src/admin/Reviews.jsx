import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useToast } from '../lib/toast'
import { Stars } from '../lib/social'
import { dateTime } from '../lib/format'
import { Spinner, Empty } from '../components/UI'

export default function AdminReviews() {
  const toast = useToast()
  const [rows, setRows] = useState(null)
  const [filter, setFilter] = useState('all')

  const load = () =>
    supabase.from('reviews').select('*, products(name, slug)').order('created_at', { ascending: false })
      .then(({ data }) => setRows(data || []))
  useEffect(() => { load() }, [])

  const toggle = async (r) => {
    const { error } = await supabase.from('reviews').update({ is_visible: !r.is_visible }).eq('id', r.id)
    if (error) return toast(errMsg(error), 'error')
    toast(r.is_visible ? 'Đã ẩn đánh giá' : 'Đã hiện đánh giá')
    load()
  }
  const remove = async (r) => {
    if (!confirm('Xóa vĩnh viễn đánh giá này?')) return
    const { error } = await supabase.from('reviews').delete().eq('id', r.id)
    if (error) return toast(errMsg(error), 'error')
    load()
  }

  const shown = (rows || []).filter((r) =>
    filter === 'all' ? true : filter === 'hidden' ? !r.is_visible : filter === 'low' ? r.rating <= 2 : true)
  const avg = rows?.length ? rows.reduce((s, r) => s + r.rating, 0) / rows.length : 0

  return (
    <div>
      <div className="admin-head">
        <div>
          <h1 className="admin-title">Đánh giá</h1>
          {rows?.length > 0 && <p className="muted small">{rows.length} đánh giá, trung bình {avg.toFixed(1)} sao</p>}
        </div>
      </div>
      <div className="chips">
        {[['all', 'Tất cả'], ['low', '1–2 sao'], ['hidden', 'Đang ẩn']].map(([k, l]) => (
          <button key={k} className={`chip ${filter === k ? 'active' : ''}`} onClick={() => setFilter(k)}>{l}</button>
        ))}
      </div>
      {rows === null ? <Spinner /> : shown.length === 0 ? <Empty title="Không có đánh giá" /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Sản phẩm</th><th>Khách hàng</th><th>Đánh giá</th><th>Ngày</th><th>Hiển thị</th><th /></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>{r.products ? <Link className="link" to={`/san-pham/${r.products.slug}`} target="_blank">{r.products.name}</Link> : '—'}</td>
                  <td>{r.reviewer_name}<div className="tiny muted">{r.size_bought}</div></td>
                  <td style={{ maxWidth: 380 }}><Stars value={r.rating} size={13} /><div className="small">{r.content || <span className="muted">Không có nội dung</span>}</div></td>
                  <td className="small muted">{dateTime(r.created_at)}</td>
                  <td><input type="checkbox" className="switch" checked={r.is_visible} onChange={() => toggle(r)} aria-label="Hiện/ẩn đánh giá" /></td>
                  <td><button className="btn btn-danger-ghost btn-sm" onClick={() => remove(r)}>Xóa</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
