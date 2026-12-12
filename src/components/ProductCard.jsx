import { Link } from 'react-router-dom'
import { ProductImage } from './UI'
import { vnd, discountPercent, img } from '../lib/format'
import { useCart } from '../lib/cart'
import { useToast } from '../lib/toast'
import { COLOR_HEX } from '../config'
import { useSocial, HeartButton, Stars } from '../lib/social'

const SIZE_ORDER = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free']

export function Swatches({ colors, max = 5 }) {
  if (!colors.length || (colors.length === 1 && colors[0] === 'Mặc định')) return null
  return (
    <div className="swatches" aria-label={`${colors.length} màu`}>
      {colors.slice(0, max).map((c) => (
        <span key={c} className="swatch" title={c} style={{ background: COLOR_HEX[c] || '#c9c9c9' }} />
      ))}
      {colors.length > max && <span className="swatch-more">+{colors.length - max}</span>}
    </div>
  )
}

export default function ProductCard({ p }) {
  const { add } = useCart()
  const { ratings } = useSocial()
  const rating = ratings[p.id]
  const toast = useToast()
  const variants = p.product_variants || []
  const off = discountPercent(p.price, p.compare_price)
  const colors = [...new Set(variants.map((v) => v.color))]
  const sizes = [...new Set(variants.map((v) => v.size))].sort((a, b) => SIZE_ORDER.indexOf(a) - SIZE_ORDER.indexOf(b))
  const soldOut = variants.length > 0 && variants.every((v) => v.stock <= 0)
  const canQuickAdd = variants.length > 0 && variants[0].id !== undefined

  // Thêm nhanh: lấy màu đầu tiên còn hàng ở size đã chọn
  const quickAdd = (size) => {
    const v = variants.find((x) => x.size === size && x.stock > 0)
    if (!v) return toast(`Size ${size} đã hết hàng`, 'error')
    add({
      variant_id: v.id, product_id: p.id, slug: p.slug, name: p.name, image: p.images?.[0] || null,
      color: v.color, size: v.size, price: p.price, stock: v.stock,
    })
  }

  return (
    <article className="pc">
      <div className="pc-media">
        <Link to={`/san-pham/${p.slug}`} className="pc-link" aria-label={p.name}>
          <ProductImage src={p.images?.[0]} name={p.name} w={600} />
          {p.images?.[1] && <img className="pc-alt" src={img(p.images[1], 600)} alt="" loading="lazy" />}
        </Link>
        <HeartButton productId={p.id} className="pc-heart" />
        <div className="pc-badges">
          {off > 0 && <span className="tag tag-sale">-{off}%</span>}
          {soldOut && <span className="tag tag-dark">Hết hàng</span>}
        </div>
        {canQuickAdd && !soldOut && (
          <div className="pc-quick">
            <span className="pc-quick-label">Thêm nhanh</span>
            <div className="pc-quick-sizes">
              {sizes.map((s) => {
                const has = variants.some((v) => v.size === s && v.stock > 0)
                return (
                  <button key={s} type="button" disabled={!has} onClick={() => quickAdd(s)}>
                    {s === 'Free' ? 'Thêm vào giỏ' : s}
                  </button>
                )
              })}
            </div>
          </div>
        )}
      </div>
      <div className="pc-body">
        <Swatches colors={colors} />
        <h3 className="pc-name"><Link to={`/san-pham/${p.slug}`}>{p.name}</Link></h3>
        {rating && (
          <div className="pc-rating"><Stars value={rating.avg} size={12} /><span>{rating.avg.toFixed(1)} ({rating.count})</span></div>
        )}
        <div className="price">
          <strong className={off > 0 ? 'is-sale' : ''}>{vnd(p.price)}</strong>
          {off > 0 && <s>{vnd(p.compare_price)}</s>}
        </div>
      </div>
    </article>
  )
}
