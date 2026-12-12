import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useCart } from '../lib/cart'
import { useToast } from '../lib/toast'
import { vnd, discountPercent } from '../lib/format'
import { Spinner, ProductImage, QtyInput, Empty } from '../components/UI'
import ProductCard from '../components/ProductCard'
import { SHOP, COLOR_HEX } from '../config'
import { useSocial, HeartButton, Stars } from '../lib/social'
import Reviews from '../components/Reviews'

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free']

function Fold({ title, children, open: initial = false }) {
  const [open, setOpen] = useState(initial)
  return (
    <div className={`fold ${open ? 'is-open' : ''}`}>
      <button className="fold-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        {title}
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d={open ? 'M5 12h14' : 'M12 5v14M5 12h14'} /></svg>
      </button>
      {open && <div className="fold-body">{children}</div>}
    </div>
  )
}

export default function ProductDetail() {
  const { slug } = useParams()
  const [p, setP] = useState(undefined)
  const [related, setRelated] = useState([])
  const [img, setImg] = useState(0)
  const [color, setColor] = useState('')
  const [size, setSize] = useState('')
  const [qty, setQty] = useState(1)
  const [sizeError, setSizeError] = useState(false)
  const { add } = useCart()
  const toast = useToast()
  const { ratings } = useSocial()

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
          supabase.from('products').select('id, name, slug, price, compare_price, images, product_variants(id, color, size, stock)')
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

  useEffect(() => {
    if (sizes.length === 1) setSize(sizes[0])
  }, [sizes])

  if (p === undefined) return <Spinner page />
  if (p === null) return <div className="container page"><Empty title="Không tìm thấy sản phẩm"><Link to="/san-pham" className="btn btn-primary">Xem sản phẩm khác</Link></Empty></div>

  const off = discountPercent(p.price, p.compare_price)
  const images = p.images?.length ? p.images : [null]
  const showColors = !(colors.length === 1 && colors[0] === 'Mặc định')

  const addToCart = () => {
    if (!size) { setSizeError(true); return toast('Vui lòng chọn size', 'error') }
    if (!variant || variant.stock <= 0) return toast('Phân loại này đã hết hàng', 'error')
    add({
      variant_id: variant.id, product_id: p.id, slug: p.slug, name: p.name, image: p.images?.[0] || null,
      color: variant.color, size: variant.size, price: p.price, stock: variant.stock,
    }, Math.min(qty, variant.stock))
  }

  return (
    <div className="container page">
      <nav className="breadcrumb" aria-label="Đường dẫn">
        <Link to="/">Trang chủ</Link><span>/</span>
        {p.categories && <><Link to={`/danh-muc/${p.categories.slug}`}>{p.categories.name}</Link><span>/</span></>}
        <span>{p.name}</span>
      </nav>

      <div className="pd">
        <div className="pd-gallery">
          <div className="pd-thumbs">
            {images.length > 1 && images.map((src, i) => (
              <button key={i} className={i === img ? 'is-active' : ''} onClick={() => setImg(i)} aria-label={`Ảnh ${i + 1}`}>
                <ProductImage src={src} name={p.name} w={160} />
              </button>
            ))}
          </div>
          <div className="pd-main">
            <ProductImage src={images[img]} name={p.name} w={1200} />
            {off > 0 && <span className="tag tag-sale pd-tag">-{off}%</span>}
          </div>
        </div>

        <div className="pd-info">
          <h1>{p.name}</h1>
          {ratings[p.id] && (
            <a href="#danh-gia" className="pd-rating" onClick={(e) => { e.preventDefault(); document.getElementById('danh-gia')?.scrollIntoView({ behavior: 'smooth' }) }}>
              <Stars value={ratings[p.id].avg} size={14} /> {ratings[p.id].avg.toFixed(1)} · {ratings[p.id].count} đánh giá
            </a>
          )}
          <div className="price price-lg">
            <strong className={off > 0 ? 'is-sale' : ''}>{vnd(p.price)}</strong>
            {off > 0 && <s>{vnd(p.compare_price)}</s>}
          </div>

          {showColors && colors.length > 0 && (
            <div className="opt">
              <div className="opt-label">Màu sắc: <b>{color}</b></div>
              <div className="opt-list">
                {colors.map((c) => (
                  <button key={c} className={`opt-swatch ${c === color ? 'is-active' : ''}`} onClick={() => { setColor(c); if (sizes.length > 1) setSize('') }}
                    aria-label={c} aria-pressed={c === color} title={c}>
                    <span style={{ background: COLOR_HEX[c] || '#c9c9c9' }} />
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="opt">
            <div className="opt-label">
              Kích thước: <b>{size || 'Chọn size'}</b>
            </div>
            <div className={`opt-list ${sizeError && !size ? 'has-error' : ''}`}>
              {sizes.map((s) => {
                const st = stockOf(s)
                return (
                  <button key={s} disabled={st <= 0} className={`opt-size ${s === size ? 'is-active' : ''}`} onClick={() => { setSize(s); setSizeError(false) }} aria-pressed={s === size}>
                    {s}
                  </button>
                )
              })}
            </div>
            {variant && variant.stock > 0 && variant.stock < 5 && <div className="small text-sale">Chỉ còn {variant.stock} sản phẩm</div>}
          </div>

          <div className="pd-buy">
            <QtyInput value={qty} onChange={setQty} max={variant?.stock || 99} />
            <button className="btn btn-primary btn-lg grow" onClick={addToCart}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8h12l-1 12H7z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>Thêm vào giỏ hàng</button>
            <HeartButton productId={p.id} className="pd-heart" />
          </div>

          <ul className="pd-perks">
            <li><b>Miễn phí giao hàng</b> cho đơn từ {vnd(SHOP.freeShipFrom)}</li>
            <li><b>Đổi trả trong 60 ngày</b>, đổi size miễn phí</li>
            <li><b>Thanh toán khi nhận hàng</b>, được kiểm tra trước</li>
          </ul>

          <Fold title="Mô tả sản phẩm" open>
            {(p.description || 'Đang cập nhật.').split('\n').map((line, i) => <p key={i}>{line}</p>)}
          </Fold>
          <Fold title="Hướng dẫn chọn size">
            <table className="size-table">
              <thead><tr><th>Size</th><th>Chiều cao</th><th>Cân nặng</th></tr></thead>
              <tbody>
                <tr><td>S</td><td>1m55 – 1m65</td><td>48 – 57kg</td></tr>
                <tr><td>M</td><td>1m65 – 1m72</td><td>57 – 66kg</td></tr>
                <tr><td>L</td><td>1m72 – 1m78</td><td>66 – 75kg</td></tr>
                <tr><td>XL</td><td>1m78 – 1m85</td><td>75 – 85kg</td></tr>
              </tbody>
            </table>
          </Fold>
          <Fold title="Giao hàng và đổi trả">
            <p>Giao hàng toàn quốc trong 2 – 4 ngày. Đổi size, đổi màu trong 60 ngày khi sản phẩm còn tem mác và chưa qua giặt.</p>
          </Fold>
        </div>
      </div>

      <Reviews productId={p.id} />

      {related.length > 0 && (
        <section className="block">
          <div className="block-head"><h2>Sản phẩm tương tự</h2></div>
          <div className="grid-products">{related.map((r) => <ProductCard key={r.id} p={r} />)}</div>
        </section>
      )}
    </div>
  )
}
