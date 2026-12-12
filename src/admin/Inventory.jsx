import { useEffect, useState } from 'react'
import { supabase, errMsg } from '../lib/supabase'
import { useToast } from '../lib/toast'
import { Spinner, Empty } from '../components/UI'

export default function Inventory() {
  const toast = useToast()
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState('all')
  const [edits, setEdits] = useState({})

  const load = () =>
    supabase.from('product_variants').select('id, color, size, stock, sku, products(id, name)').order('product_id').order('id')
      .then(({ data }) => { setRows(data || []); setEdits({}) })
  useEffect(() => { load() }, [])

  const shown = (rows || []).filter((v) => {
    const text = `${v.products?.name} ${v.color} ${v.size} ${v.sku || ''}`.toLowerCase()
    if (q && !text.includes(q.toLowerCase())) return false
    if (filter === 'low') return v.stock > 0 && v.stock < 5
    if (filter === 'out') return v.stock === 0
    return true
  })

  const changed = Object.keys(edits).filter((id) => {
    const v = rows?.find((r) => String(r.id) === id)
    return v && Number(edits[id]) !== v.stock
  })

  const saveAll = async () => {
    for (const id of changed) {
      const { error } = await supabase.from('product_variants').update({ stock: Math.max(0, Number(edits[id]) || 0) }).eq('id', id)
      if (error) return toast(errMsg(error), 'error')
    }
    toast(`Đã cập nhật ${changed.length} dòng tồn kho`)
    load()
  }

  const adjust = (v, delta) => setEdits((e) => ({ ...e, [v.id]: Math.max(0, Number(e[v.id] ?? v.stock) + delta) }))

  return (
    <div>
      <div className="admin-head">
        <h1 className="admin-title">Tồn kho</h1>
        <button className="btn btn-primary" disabled={!changed.length} onClick={saveAll}>
          Lưu thay đổi {changed.length ? `(${changed.length})` : ''}
        </button>
      </div>
      <div className="toolbar">
        <input placeholder="Tìm theo tên, màu, size, SKU..." value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">Tất cả</option>
          <option value="low">Sắp hết (&lt; 5)</option>
          <option value="out">Hết hàng</option>
        </select>
      </div>
      {rows === null ? <Spinner /> : shown.length === 0 ? <Empty title="Không có dữ liệu" /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Sản phẩm</th><th>Màu</th><th>Size</th><th>SKU</th><th>Tồn kho</th></tr></thead>
            <tbody>
              {shown.map((v) => {
                const val = edits[v.id] ?? v.stock
                const dirty = Number(val) !== v.stock
                return (
                  <tr key={v.id} className={dirty ? 'row-dirty' : ''}>
                    <td>{v.products?.name}</td>
                    <td>{v.color}</td>
                    <td>{v.size}</td>
                    <td className="small muted">{v.sku || '—'}</td>
                    <td>
                      <div className="stock-edit">
                        <button type="button" onClick={() => adjust(v, -1)}>−</button>
                        <input type="number" min={0} value={val} onChange={(e) => setEdits({ ...edits, [v.id]: e.target.value })}
                          className={Number(val) === 0 ? 'zero' : Number(val) < 5 ? 'low' : ''} />
                        <button type="button" onClick={() => adjust(v, 1)}>+</button>
                        <button type="button" className="tiny-btn" onClick={() => adjust(v, 10)}>+10</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
