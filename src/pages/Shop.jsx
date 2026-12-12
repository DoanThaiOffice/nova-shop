import { useEffect, useMemo, useState } from 'react'
import { useParams, useSearchParams, useOutletContext, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import ProductCard from '../components/ProductCard'
import { Spinner, Empty } from '../components/UI'

const SORTS = {
  new: { label: 'Mới nhất', col: 'created_at', asc: false },
  priceAsc: { label: 'Giá thấp → cao', col: 'price', asc: true },
  priceDesc: { label: 'Giá cao → thấp', col: 'price', asc: false },
  name: { label: 'Tên A → Z', col: 'name', asc: true },
}
const PRICE_RANGES = [
  { key: '', label: 'Mức giá' },
  { key: '0-200000', label: 'Dưới 200K' },
  { key: '200000-350000', label: '200K - 350K' },
  { key: '350000-99999999', label: 'Trên 350K' },
]

export default function Shop({ mode }) {
  const { slug } = useParams()
  const { categories } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''
  const sort = params.get('sort') || 'new'
  const price = params.get('price') || ''
  const size = params.get('size') || ''
  const [products, setProducts] = useState(null)

  const category = categories.find((c) => c.slug === slug)

  useEffect(() => {
    if (slug && !category) return // chờ danh mục tải xong
    setProducts(null)
    const s = SORTS[sort] || SORTS.new
    let query = supabase
      .from('products')
      .select('id, name, slug, price, compare_price, images, category_id, product_variants(id, color, size, stock)')
      .eq('is_active', true)
      .order(s.col, { ascending: s.asc })
    if (category) query = query.eq('category_id', category.id)
    if (mode === 'sale') query = query.not('compare_price', 'is', null)
    if (q) query = query.ilike('name', `%${q}%`)
    if (price) {
      const [min, max] = price.split('-').map(Number)
      query = query.gte('price', min).lt('price', max)
    }
    query.then(({ data }) => setProducts(data || []))
  }, [slug, category, q, sort, price, mode])

  const shown = useMemo(() => {
    if (!products) return null
    let list = mode === 'sale' ? products.filter((p) => p.compare_price > p.price) : products
    if (!size) return list
    return list.filter((p) => p.product_variants?.some((v) => v.size === size && v.stock > 0))
  }, [products, size])

  const sizes = useMemo(() => {
    const all = new Set()
    products?.forEach((p) => p.product_variants?.forEach((v) => all.add(v.size)))
    const order = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free']
    return [...all].sort((a, b) => order.indexOf(a) - order.indexOf(b))
  }, [products])

  const setParam = (k, v) => {
    const next = new URLSearchParams(params)
    v ? next.set(k, v) : next.delete(k)
    setParams(next)
  }

  return (
    <div className="container page">
      <div className="breadcrumb">
        <Link to="/">Trang chủ</Link><span>/</span><Link to="/san-pham">Sản phẩm</Link>
        {category && <><span>/</span><span>{category.name}</span></>}
      </div>
      <div className="shop-head">
        <h1>{q ? `Kết quả cho "${q}"` : category?.name || (mode === 'sale' ? 'Ưu đãi' : mode === 'new' ? 'Hàng mới' : 'Tất cả sản phẩm')}</h1>
        {shown && <span className="muted">{shown.length} sản phẩm</span>}
      </div>

      <div className="filters">
        <div className="chips">
          <Link to="/san-pham" className={`chip ${!slug ? 'active' : ''}`}>Tất cả</Link>
          {categories.map((c) => (
            <Link key={c.id} to={`/danh-muc/${c.slug}`} className={`chip ${slug === c.slug ? 'active' : ''}`}>{c.name}</Link>
          ))}
        </div>
        <div className="filter-selects">
          <select value={price} className={price ? 'is-set' : ''} aria-label="Lọc theo giá" onChange={(e) => setParam('price', e.target.value)}>
            {PRICE_RANGES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
          </select>
          <select value={size} className={size ? 'is-set' : ''} aria-label="Lọc theo size" onChange={(e) => setParam('size', e.target.value)}>
            <option value="">Size</option>
            {sizes.map((s) => <option key={s} value={s}>Size {s}</option>)}
          </select>
          <select value={sort} aria-label="Sắp xếp" onChange={(e) => setParam('sort', e.target.value)}>
            {Object.entries(SORTS).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
          </select>
        </div>
      </div>

      {shown === null ? <Spinner /> : shown.length === 0 ? (
        <Empty title="Không tìm thấy sản phẩm phù hợp">
          <Link to="/san-pham" className="btn btn-ghost">Xem tất cả sản phẩm</Link>
        </Empty>
      ) : (
        <div className="grid-products">
          {shown.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      )}
    </div>
  )
}
