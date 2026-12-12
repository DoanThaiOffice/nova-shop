import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useToast } from '../lib/toast'
import { vnd } from '../lib/format'
import { Spinner, Empty, ProductImage } from '../components/UI'

export default function Products() {
  const toast = useToast()
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [cats, setCats] = useState([])

  const load = () =>
    supabase.from('products').select('id, name, slug, price, compare_price, images, is_active, is_featured, category_id, categories(name), product_variants(stock)')
      .order('created_at', { ascending: false })
      .then(({ data }) => setRows(data || []))

  useEffect(() => {
    load()
    supabase.from('categories').select('id, name').order('sort_order').then(({ data }) => setCats(data || []))
  }, [])

  const toggle = async (p, field) => {
    const { error } = await supabase.from('products').update({ [field]: !p[field] }).eq('id', p.id)
    if (error) return toast(errMsg(error), 'error')
    load()
  }

  const remove = async (p) => {
    if (!confirm(`Xóa sản phẩm "${p.name}"? Đơn hàng cũ vẫn giữ thông tin sản phẩm.`)) return
    const { error } = await supabase.from('products').delete().eq('id', p.id)
    if (error) return toast(errMsg(error), 'error')
    toast('Đã xóa sản phẩm')
    load()
  }

  const shown = (rows || []).filter((p) =>
    (!q || p.name.toLowerCase().includes(q.toLowerCase())) && (!cat || String(p.category_id) === cat))

  return (
    <div>
      <div className="admin-head">
        <h1 className="admin-title">Sản phẩm</h1>
        <Link to="/admin/san-pham/moi" className="btn btn-primary">+ Thêm sản phẩm</Link>
      </div>
      <div className="toolbar">
        <input placeholder="Tìm sản phẩm..." value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Tất cả danh mục</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      {rows === null ? <Spinner /> : shown.length === 0 ? <Empty title="Chưa có sản phẩm" /> : (
        <div className="card table-wrap">
          <table className="table">
            <thead><tr><th>Sản phẩm</th><th>Danh mục</th><th>Giá</th><th>Tồn kho</th><th>Hiển thị</th><th>Nổi bật</th><th /></tr></thead>
            <tbody>
              {shown.map((p) => {
                const stock = p.product_variants.reduce((s, v) => s + v.stock, 0)
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="row-gap nowrap">
                        <ProductImage src={p.images?.[0]} name={p.name} className="mini-thumb" />
                        <Link className="link-plain" to={`/admin/san-pham/${p.id}`}><b>{p.name}</b></Link>
                      </div>
                    </td>
                    <td className="small">{p.categories?.name || '—'}</td>
                    <td>{vnd(p.price)}{p.compare_price ? <div className="tiny muted"><s>{vnd(p.compare_price)}</s></div> : null}</td>
                    <td><span className={`badge ${stock === 0 ? 'badge-red' : stock < 10 ? 'badge-amber' : 'badge-gray'}`}>{stock}</span></td>
                    <td><input type="checkbox" className="switch" checked={p.is_active} onChange={() => toggle(p, 'is_active')} /></td>
                    <td><input type="checkbox" className="switch" checked={p.is_featured} onChange={() => toggle(p, 'is_featured')} /></td>
                    <td className="nowrap">
                      <Link to={`/admin/san-pham/${p.id}`} className="btn btn-ghost btn-sm">Sửa</Link>
                      <button className="btn btn-danger-ghost btn-sm" onClick={() => remove(p)}>Xóa</button>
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
