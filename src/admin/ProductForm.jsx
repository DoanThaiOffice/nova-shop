import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase, errMsg, uploadImage } from '../lib/supabase'
import { useToast } from '../lib/toast'
import { slugify } from '../lib/format'
import { Spinner, Field } from '../components/UI'
import { useAuth } from '../lib/auth'
import { Ic, StockPill } from './ui'

const EMPTY = { name: '', slug: '', category_id: '', price: '', compare_price: '', description: '', images: [], is_active: true, is_featured: false }

export default function ProductForm() {
  const { id } = useParams()
  const isNew = !id
  const toast = useToast()
  const nav = useNavigate()
  const [form, setForm] = useState(isNew ? EMPTY : null)
  const [cats, setCats] = useState([])
  const [variants, setVariants] = useState([])
  const [removed, setRemoved] = useState([])
  const [uploading, setUploading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [bulk, setBulk] = useState({ colors: '', sizes: 'S, M, L, XL' })
  const { can } = useAuth()

  useEffect(() => {
    supabase.from('categories').select('id, name').order('sort_order').then(({ data }) => setCats(data || []))
    if (!isNew) {
      supabase.from('products').select('*, product_variants(*)').eq('id', id).single().then(({ data }) => {
        if (!data) return
        const { product_variants, ...p } = data
        setForm({ ...p, category_id: p.category_id ?? '', compare_price: p.compare_price ?? '' })
        setVariants(product_variants.sort((a, b) => a.id - b.id))
      })
    }
  }, [id]) // eslint-disable-line

  if (!form) return <Spinner />

  const set = (k) => (e) => {
    const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((f) => ({ ...f, [k]: v, ...(k === 'name' && isNew ? { slug: slugify(v) } : {}) }))
  }

  const onFiles = async (e) => {
    const files = [...e.target.files]
    if (!files.length) return
    setUploading(true)
    try {
      const urls = []
      for (const f of files) urls.push(await uploadImage(f, 'products'))
      setForm((f) => ({ ...f, images: [...f.images, ...urls] }))
    } catch (err) {
      toast(errMsg(err), 'error')
    }
    setUploading(false)
    e.target.value = ''
  }

  const moveImage = (i, dir) => {
    const imgs = [...form.images]
    const j = i + dir
    if (j < 0 || j >= imgs.length) return
    ;[imgs[i], imgs[j]] = [imgs[j], imgs[i]]
    setForm({ ...form, images: imgs })
  }

  const setVar = (idx, k, v) => setVariants((vs) => vs.map((x, i) => (i === idx ? { ...x, [k]: v } : x)))
  const delVar = (idx) => {
    const v = variants[idx]
    if (v.id && v.stock > 0 && !confirm(`Phân loại ${v.color} / ${v.size} còn ${v.stock} sản phẩm trong kho. Vẫn xóa?`)) return
    if (v.id) setRemoved((r) => [...r, v.id])
    setVariants((vs) => vs.filter((_, i) => i !== idx))
  }
  const addVar = () => setVariants((vs) => [...vs, { color: 'Mặc định', size: 'Free', stock: 0, sku: '' }])
  const genVariants = () => {
    const colors = bulk.colors.split(',').map((s) => s.trim()).filter(Boolean)
    const sizes = bulk.sizes.split(',').map((s) => s.trim()).filter(Boolean)
    const list = []
    for (const c of colors.length ? colors : ['Mặc định'])
      for (const s of sizes.length ? sizes : ['Free'])
        if (!variants.some((v) => v.color === c && v.size === s)) list.push({ color: c, size: s, stock: 0, sku: '' })
    setVariants((vs) => [...vs, ...list])
  }

  const save = async (e) => {
    e.preventDefault()
    const keys = variants.map((v) => `${v.color}|${v.size}`)
    if (new Set(keys).size !== keys.length) return toast('Có phân loại bị trùng màu + size', 'error')
    setBusy(true)
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || slugify(form.name),
      category_id: form.category_id || null,
      price: Number(form.price) || 0,
      compare_price: form.compare_price === '' ? null : Number(form.compare_price),
      description: form.description,
      images: form.images,
      is_active: form.is_active,
      is_featured: form.is_featured,
    }
    let productId = id
    if (isNew) {
      const { data, error } = await supabase.from('products').insert(payload).select('id').single()
      if (error) { setBusy(false); return toast(errMsg(error), 'error') }
      productId = data.id
    } else {
      const { error } = await supabase.from('products').update(payload).eq('id', id)
      if (error) { setBusy(false); return toast(errMsg(error), 'error') }
    }

    if (removed.length) {
      const { error } = await supabase.from('product_variants').delete().in('id', removed)
      if (error) toast(errMsg(error), 'error')
    }
    for (const v of variants) {
      // Tồn kho KHÔNG sửa ở đây: chỉ thay đổi qua trang Tồn kho (có ghi sổ kho)
      const row = { product_id: productId, color: v.color.trim() || 'Mặc định', size: v.size.trim() || 'Free', sku: v.sku || null }
      const { error } = v.id
        ? await supabase.from('product_variants').update(row).eq('id', v.id)
        : await supabase.from('product_variants').insert({ ...row, stock: 0 })
      if (error) toast(`${row.color}/${row.size}: ${errMsg(error)}`, 'error')
    }
    setBusy(false)
    toast('Đã lưu sản phẩm')
    nav('/admin/san-pham')
  }

  return (
    <form onSubmit={save}>
      <Link to="/admin/san-pham" className="link small">← Danh sách sản phẩm</Link>
      <div className="admin-head">
        <h1 className="admin-title">{isNew ? 'Thêm sản phẩm' : 'Sửa sản phẩm'}</h1>
        <div className="admin-head-actions">
          <Link to="/admin/san-pham" className="btn btn-ghost">Hủy</Link>
          <button className="btn btn-primary" disabled={busy || uploading}>{busy ? 'Đang lưu...' : 'Lưu sản phẩm'}</button>
        </div>
      </div>

      <div className="checkout">
        <div className="stack">
          <div className="card stack">
            <Field label="Tên sản phẩm *"><input required value={form.name} onChange={set('name')} /></Field>
            <Field label="Đường dẫn (slug)" hint="Tự tạo từ tên, dùng trong link sản phẩm"><input value={form.slug} onChange={set('slug')} /></Field>
            <Field label="Mô tả"><textarea rows={6} value={form.description || ''} onChange={set('description')} /></Field>
          </div>

          <div className="card stack">
            <h3>Hình ảnh</h3>
            <div className="img-grid">
              {form.images.map((src, i) => (
                <div className="img-item" key={src}>
                  <img src={src} alt="" />
                  {i === 0 && <span className="img-main">Ảnh chính</span>}
                  <div className="img-actions">
                    <button type="button" onClick={() => moveImage(i, -1)}>←</button>
                    <button type="button" onClick={() => moveImage(i, 1)}>→</button>
                    <button type="button" onClick={() => setForm({ ...form, images: form.images.filter((x) => x !== src) })} aria-label="Xóa ảnh" title="Xóa ảnh"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M14 6 6 14" /></svg></button>
                  </div>
                </div>
              ))}
              <label className="img-upload">
                <input type="file" accept="image/*" multiple onChange={onFiles} hidden />
                {uploading ? 'Đang tải ảnh' : <>{Ic.image} Tải ảnh lên</>}
              </label>
            </div>
          </div>

          <div className="card stack">
            <div className="row-between">
              <h3 style={{ margin: 0 }}>Phân loại (màu × size)</h3>
              {!isNew && can('inventory.manage') && <Link to={`/admin/ton-kho?q=${encodeURIComponent(form.name)}`} className="btn btn-ghost btn-sm">{Ic.box} Nhập / xuất kho</Link>}
            </div>
            <p className="tiny muted" style={{ marginTop: -6 }}>Số lượng tồn kho được quản lý ở trang <b>Tồn kho</b> (có lưu lịch sử nhập, xuất). Phân loại mới tạo sẽ có tồn kho bằng 0.</p>
            <div className="bulk">
              <Field label="Màu (cách nhau dấu phẩy)"><input placeholder="Đen, Trắng" value={bulk.colors} onChange={(e) => setBulk({ ...bulk, colors: e.target.value })} /></Field>
              <Field label="Size"><input value={bulk.sizes} onChange={(e) => setBulk({ ...bulk, sizes: e.target.value })} /></Field>
              <button type="button" className="btn btn-dark" onClick={genVariants}>Tạo nhanh</button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Màu</th><th>Size</th><th>Mã SKU</th><th>Tồn kho</th><th /></tr></thead>
                <tbody>
                  {variants.map((v, i) => (
                    <tr key={v.id || `n${i}`}>
                      <td><input aria-label={`Màu phân loại ${i + 1}`} value={v.color} onChange={(e) => setVar(i, 'color', e.target.value)} /></td>
                      <td><input aria-label={`Size phân loại ${i + 1}`} value={v.size} onChange={(e) => setVar(i, 'size', e.target.value)} className="w-80" /></td>
                      <td><input aria-label={`Mã SKU phân loại ${i + 1}`} value={v.sku || ''} onChange={(e) => setVar(i, 'sku', e.target.value)} placeholder="Không bắt buộc" /></td>
                      <td>{v.id ? <StockPill n={v.stock} /> : <span className="tiny muted">Mới, tồn kho 0</span>}</td>
                      <td><button type="button" className="ibtn ibtn-danger" onClick={() => delVar(i)} title="Xóa phân loại" aria-label="Xóa phân loại">{Ic.trash}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div><button type="button" className="btn btn-ghost btn-sm" onClick={addVar}>{Ic.plus} Thêm 1 phân loại</button></div>
          </div>
        </div>

        <div className="card stack">
          <h3>Giá & hiển thị</h3>
          <Field label="Danh mục">
            <select value={form.category_id} onChange={set('category_id')}>
              <option value="">— Không có —</option>
              {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Giá bán (đ) *"><input required type="number" min={0} value={form.price} onChange={set('price')} /></Field>
          <Field label="Giá gốc (đ)" hint="Để trống nếu không giảm giá"><input type="number" min={0} value={form.compare_price} onChange={set('compare_price')} /></Field>
          <label className="check"><input type="checkbox" checked={form.is_active} onChange={set('is_active')} /> Đang bán (hiển thị trên web)</label>
          <label className="check"><input type="checkbox" checked={form.is_featured} onChange={set('is_featured')} /> Sản phẩm nổi bật (trang chủ)</label>
        </div>
      </div>
    </form>
  )
}
