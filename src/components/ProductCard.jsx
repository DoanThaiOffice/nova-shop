import { Link } from 'react-router-dom'
import { ProductImage } from './UI'
import { vnd, discountPercent } from '../lib/format'

export default function ProductCard({ p }) {
  const off = discountPercent(p.price, p.compare_price)
  const colors = [...new Set((p.product_variants || []).map((v) => v.color))]
  const soldOut = p.product_variants && p.product_variants.length > 0 && p.product_variants.every((v) => v.stock <= 0)
  return (
    <Link to={`/san-pham/${p.slug}`} className="pcard">
      <div className="pcard-media">
        <ProductImage src={p.images?.[0]} name={p.name} />
        {p.images?.[1] && <img className="pcard-hover" src={p.images[1]} alt="" loading="lazy" />}
        {off > 0 && <span className="pcard-tag">-{off}%</span>}
        {soldOut && <span className="pcard-soldout">Hết hàng</span>}
      </div>
      <div className="pcard-body">
        {colors.length > 1 && <div className="pcard-colors">{colors.length} màu</div>}
        <h3 className="pcard-name">{p.name}</h3>
        <div className="price">
          <strong>{vnd(p.price)}</strong>
          {off > 0 && <s>{vnd(p.compare_price)}</s>}
        </div>
      </div>
    </Link>
  )
}
