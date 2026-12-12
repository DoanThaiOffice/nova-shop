import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useToast } from '../lib/toast'
import { useAuth } from '../lib/auth'
import { vnd, discountPercent } from '../lib/format'
import { Spinner, Empty, ProductImage } from '../components/UI'
import { Ic, IconBtn, SearchBox, StockPill, PageHead } from './ui'

export default function Products() {
  const toast = useToast()
  const nav = useNavigate()
  const { can } = useAuth()
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [status, setStatus] = useState('all')
  const [cats, setCats] = useState([])

  const load = () =>
    supabase.from('products').select('id, name, slug, price, compare_price, images, is_active, is_featured, category_id, categories(name), product_variants(id, color, size, stock)')
      .order('created_at', { ascending: false }).order('id', { ascending: false })
      .then(({ data }) => setRows(data || []))

  useEffect(() => {
    load()
    supabase.from('categories').select('id, name').order('sort_order').then(({ data }) => setCats(data || []))
  }, [])

  const toggle = async (p, field) => {
    setRows((r) => r.map((x) => (x.id === p.id ? { ...x, [field]: !p[field] } : x)))
    const { error } = await supabase.from('products').update({ [field]: !p[field] }).eq('id', p.id)
    if (error) { toast(errMsg(error), 'error'); load() }
  }

  const remove = async (p) => {
    if (!confirm(`Xóa sản phẩm "${p.name}"? Đơn hàng cũ vẫn giữ thông tin sản phẩm.`)) return
    const { error } = await supabase.from('products').delete().eq('id', p.id)
    if (error) return toast(errMsg(error), 'error')
    toast('Đã xóa sản phẩm')
    load()
  }

  const enriched = useMemo(() => (rows || []).map((p) => ({
    ...p,
    stock: p.product_variants.reduce((s, v) => s + v.stock, 0),
    outVariants: p.product_variants.filter((v) => v.stock <= 0).length,
  })), [rows])

  const counts = {
    all: enriched.length,
    active: enriched.filter((p) => p.is_active).length,
    hidden: enriched.filter((p) => !p.is_active).length,
    low: enriched.filter((p) => p.stock < 10).length,
  }

  const shown = enriched.filter((p) =>
    (!q || p.name.toLowerCase().includes(q.toLowerCase())) &&
    (!cat || String(p.category_id) === cat) &&
    (status === 'all' || (status === 'active' && p.is_active) || (status === 'hidden' && !p.is_active) || (status === 'low' && p.stock < 10)))

  return (
    <div>
      <PageHead title="Sản phẩm" sub={rows ? `${counts.all} sản phẩm, ${counts.active} đang bán` : null}>
        <Link to="/admin/san-pham/moi" className="btn btn-primary">{Ic.plus} Thêm sản phẩm</Link>
      </PageHead>

      <div className="seg-tabs">
        {[['all', 'Tất cả'], ['active', 'Đang bán'], ['hidden', 'Đang ẩn'], ['low', 'Sắp hết / hết hàng']].map(([k, l]) => (
          <button key={k} className={status === k ? 'is-active' : ''} onClick={() => setStatus(k)}>{l}<span>{counts[k]}</span></button>
        ))}
      </div>

      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Tìm theo tên sản phẩm" />
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Lọc theo danh mục">
          <option value="">Tất cả danh mục</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {rows === null ? <Spinner /> : shown.length === 0 ? (
        <Empty title="Không có sản phẩm phù hợp"><Link to="/admin/san-pham/moi" className="btn btn-primary">Thêm sản phẩm</Link></Empty>
      ) : (
        <div className="card table-wrap">
          <table className="table table-rich">
            <thead>
              <tr><th>Sản phẩm</th><th>Danh mục</th><th className="num">Giá bán</th><th>Tồn kho</th><th className="center">Hiển thị</th><th className="center">Nổi bật</th><th /></tr>
            </thead>
            <tbody>
              {shown.map((p) => {
                const off = discountPercent(p.price, p.compare_price)
                return (
                  <tr key={p.id} className={!p.is_active ? 'is-muted' : ''} onDoubleClick={() => nav(`/admin/san-pham/${p.id}`)}>
                    <td>
                      <Link to={`/admin/san-pham/${p.id}`} className="cell-product">
                        <ProductImage src={p.images?.[0]} name={p.name} className="cell-thumb" w={120} />
                        <span>
                          <b>{p.name}</b>
                          <span className="tiny muted">{p.product_variants.length} phân loại{p.outVariants > 0 && <> · <span className="text-sale">{p.outVariants} hết hàng</span></>}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="small">{p.categories?.name || <span className="muted">Chưa phân loại</span>}</td>
                    <td className="num">
                      <b>{vnd(p.price)}</b>
                      {off > 0 && <div className="tiny"><s className="muted">{vnd(p.compare_price)}</s> <span className="text-sale">-{off}%</span></div>}
                    </td>
                    <td>
                      {can('inventory.manage')
                        ? <Link to={`/admin/ton-kho?q=${encodeURIComponent(p.name)}`} title="Xem và điều chỉnh ở trang Tồn kho"><StockPill n={p.stock} /></Link>
                        : <StockPill n={p.stock} />}
                    </td>
                    <td className="center"><input type="checkbox" className="switch" checked={p.is_active} onChange={() => toggle(p, 'is_active')} aria-label="Hiển thị trên web" /></td>
                    <td className="center"><input type="checkbox" className="switch" checked={p.is_featured} onChange={() => toggle(p, 'is_featured')} aria-label="Sản phẩm nổi bật" /></td>
                    <td>
                      <div className="row-actions">
                        <a className="ibtn" href={`#/san-pham/${p.slug}`} target="_blank" rel="noreferrer" title="Xem trên web" aria-label="Xem trên web">{Ic.external}</a>
                        <Link className="ibtn" to={`/admin/san-pham/${p.id}`} title="Sửa" aria-label="Sửa">{Ic.edit}</Link>
                        <IconBtn icon={Ic.trash} label="Xóa" danger onClick={() => remove(p)} />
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
