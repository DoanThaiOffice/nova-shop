import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useToast } from '../lib/toast'
import { Stars } from '../lib/social'
import { dateTime } from '../lib/format'
import { Spinner, Empty } from '../components/UI'
import { Ic, IconBtn, PageHead } from './ui'

export default function AdminReviews() {
  const toast = useToast()
  const [rows, setRows] = useState(null)
  const [filter, setFilter] = useState('all')

  const load = () =>
    supabase.from('reviews').select('*, products(name, slug)').order('created_at', { ascending: false }).order('id', { ascending: false })
      .then(({ data }) => setRows(data || []))
  useEffect(() => { load() }, [])

  const toggle = async (r) => {
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, is_visible: !r.is_visible } : x)))
    const { error } = await supabase.from('reviews').update({ is_visible: !r.is_visible }).eq('id', r.id)
    if (error) { toast(errMsg(error), 'error'); load(); return }
    toast(r.is_visible ? 'Đã ẩn đánh giá' : 'Đã hiện đánh giá')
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
      <PageHead title="Đánh giá" sub={rows?.length > 0 ? `${rows.length} đánh giá, trung bình ${avg.toFixed(1)} sao` : 'Khách chỉ đánh giá được sau khi đơn hoàn thành.'} />
      <div className="seg-tabs">
        {[['all', 'Tất cả', (rows || []).length], ['low', '1–2 sao', (rows || []).filter((r) => r.rating <= 2).length], ['hidden', 'Đang ẩn', (rows || []).filter((r) => !r.is_visible).length]].map(([k, l, n]) => (
          <button key={k} className={filter === k ? 'is-active' : ''} onClick={() => setFilter(k)}>{l}<span>{n}</span></button>
        ))}
      </div>
      {rows === null ? <Spinner /> : shown.length === 0 ? <Empty title="Không có đánh giá" /> : (
        <div className="card table-wrap">
          <table className="table table-rich">
            <thead><tr><th>Sản phẩm</th><th>Khách hàng</th><th>Đánh giá</th><th>Ngày</th><th className="center">Hiển thị</th><th /></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>{r.products ? <Link className="link" to={`/san-pham/${r.products.slug}`} target="_blank">{r.products.name}</Link> : '—'}</td>
                  <td><div className="cell-person"><span className="avatar-sm">{(r.reviewer_name || '?').trim().split(' ').pop()[0]}</span><span><b className="small">{r.reviewer_name}</b>{r.size_bought && <span className="tiny muted">Đã mua size {r.size_bought}</span>}</span></div></td>
                  <td style={{ maxWidth: 380 }}><Stars value={r.rating} size={13} /><div className="small">{r.content || <span className="muted">Không có nội dung</span>}</div></td>
                  <td className="small muted nowrap">{dateTime(r.created_at)}</td>
                  <td className="center"><input type="checkbox" className="switch" checked={r.is_visible} onChange={() => toggle(r)} aria-label="Hiện/ẩn đánh giá" /></td>
                  <td><div className="row-actions"><IconBtn icon={Ic.trash} label="Xóa đánh giá" danger onClick={() => remove(r)} /></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
