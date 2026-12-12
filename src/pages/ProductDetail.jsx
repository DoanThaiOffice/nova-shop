import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCart } from '../lib/cart'
import { useToast } from '../lib/toast'
import { vnd, discountPercent } from '../lib/format'
import { Spinner, ProductImage, QtyInput, Empty } from '../components/UI'
import ProductCard from '../components/ProductCard'
import { SHOP } from '../config'

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free']

export default function ProductDetail() {
  const { slug } = useParams()
  const [p, setP] = useState(undefined)
  const [related, setRelated] = useState([])
  const [img, setImg] = useState(0)
  const [color, setColor] = useState('')
  const [size, setSize] = useState('')
  const [qty, setQty] = useState(1)
  const { add } = useCart()
  const toast = useToast()

  useEffect(() => {
    setP(undefined)
    setImg(0)
    setQty(1)
    supabase
      .from('products')
      .select('*, categories(name, slug), product_variants(*)')
      .eq('slug', slug)
      .eq('is_active', true)
      .maybeSingle()
      .then(({ data }) => {
        setP(data)
        if (!data) return
        const firstInStock = data.product_variants.find((v) => v.stock > 0) || data.product_variants[0]
        setColor(firstInStock?.color || '')
        setSize('')
        if (data.category_id) {
          supabase.from('products').select('id, name, slug, price, compare_price, images, product_variants(color, stock)')
            .eq('is_active', true).eq('category_id', data.category_id).neq('id', data.id).limit(4)
            .then(({ data: r }) => setRelated(r || []))
        }
      })
  }, [slug])

  const variants = p?.product_variants || []
  const colors = useMemo(() => [...new Set(variants.map((v) => v.color))], [variants])
  const sizes = useMemo(
    () => [...new Set(variants.map((v) => v.size))].sort((a, b) => SIZE_ORDER.indexOf(a) - SIZE_ORDER.indexOf(b)),
    [variants]
  )
  const variant = variants.find((v) => v.color === color && v.size === size)
  const stockOf = (s) => variants.find((v) => v.color === color && v.size === s)?.stock ?? 0

  if (p === undefined) return <Spinner page />
  if (p === null) return <Empty title="Không tìm thấy sản phẩm"><Link to="/san-pham" className="btn btn-ghost">Quay lại cửa hàng</Link></Empty>

  const off = discountPercent(p.price, p.compare_price)
  const images = p.images?.length ? p.images : [null]

  const addToCart = () => {
    if (!size) return toast('Vui lòng chọn size', 'error')
    if (!variant || variant.stock <= 0) return toast('Phân loại này đã hết hàng', 'error')
    add({
      variant_id: variant.id, product_id: p.id, slug: p.slug, name: p.name, image: p.images?.[0] || null,
      color: variant.color, size: variant.size, price: p.price, stock: variant.stock,
    }, Math.min(qty, variant.stock))
  }

  return (
    <div className="container section">
      <div className="breadcrumb">
        <Link to="/">Trang chủ</Link> / {p.categories && <><Link to={`/danh-muc/${p.categories.slug}`}>{p.categories.name}</Link> / </>}
        <span>{p.name}</span>
      </div>

      <div className="pd">
        <div className="pd-gallery">
          <div className="pd-main"><ProductImage src={images[img]} name={p.name} /></div>
          {images.length > 1 && (
            <div className="pd-thumbs">
              {images.map((src, i) => (
                <button key={i} className={i === img ? 'active' : ''} onClick={() => setImg(i)}>
                  <ProductImage src={src} name={p.name} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="pd-info">
          <h1>{p.name}</h1>
          <div className="price price-lg">
            <strong>{vnd(p.price)}</strong>
            {off > 0 && <><s>{vnd(p.compare_price)}</s><span className="badge badge-red">-{off}%</span></>}
          </div>

          {colors.length > 0 && (
            <div className="opt">
              <div className="opt-label">Màu sắc: <b>{color}</b></div>
              <div className="opt-list">
                {colors.map((c) => (
                  <button key={c} className={`opt-btn ${c === color ? 'active' : ''}`} onClick={() => { setColor(c); setSize('') }}>{c}</button>
                ))}
              </div>
            </div>
          )}

          <div className="opt">
            <div className="opt-label">Kích thước: <b>{size || 'Chọn size'}</b></div>
            <div className="opt-list">
              {sizes.map((s) => {
                const st = stockOf(s)
                return (
                  <button key={s} disabled={st <= 0} className={`opt-btn size ${s === size ? 'active' : ''}`} onClick={() => setSize(s)}>
                    {s}
                  </button>
                )
              })}
            </div>
            {variant && (
              <div className={`small ${variant.stock < 5 ? 'text-danger' : 'muted'}`}>
                {variant.stock > 0 ? `Còn ${variant.stock} sản phẩm` : 'Hết hàng'}
              </div>
            )}
          </div>

          <div className="pd-buy">
            <QtyInput value={qty} onChange={setQty} max={variant?.stock || 99} />
            <button className="btn btn-primary btn-lg grow" onClick={addToCart}>Thêm vào giỏ hàng</button>
          </div>

          <ul className="pd-perks">
            <li>🚚 Miễn phí giao hàng cho đơn từ {vnd(SHOP.freeShipFrom)}</li>
            <li>↺ Đổi trả trong 60 ngày</li>
            <li>💵 Thanh toán khi nhận hàng</li>
          </ul>

          <div className="pd-desc">
            <h3>Mô tả sản phẩm</h3>
            {(p.description || 'Đang cập nhật.').split('\n').map((line, i) => <p key={i}>{line}</p>)}
          </div>
        </div>
      </div>

      {related.length > 0 && (
        <section className="section">
          <div className="section-head"><h2>Có thể bạn cũng thích</h2></div>
          <div className="grid-products">{related.map((r) => <ProductCard key={r.id} p={r} />)}</div>
        </section>
      )}
    </div>
  )
}
