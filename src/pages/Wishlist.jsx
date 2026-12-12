import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useSocial } from '../lib/social'
import ProductCard from '../components/ProductCard'
import { Spinner, Empty } from '../components/UI'

export default function Wishlist() {
  const { user, loading } = useAuth()
  const { wish } = useSocial()
  const [products, setProducts] = useState(null)

  useEffect(() => {
    if (!user) return
    const ids = [...wish]
    if (!ids.length) { setProducts([]); return }
    supabase.from('products')
      .select('id, name, slug, price, compare_price, images, product_variants(id, color, size, stock)')
      .in('id', ids).eq('is_active', true)
      .then(({ data }) => setProducts(data || []))
  }, [user, wish])

  if (loading) return <Spinner page />

  return (
    <div className="container page">
      <div className="shop-head">
        <h1>Sản phẩm yêu thích</h1>
        {user && products && <span className="muted">{products.length} sản phẩm</span>}
      </div>
      {!user ? (
        <Empty title="Đăng nhập để xem sản phẩm bạn đã lưu">
          <Link to="/dang-nhap?next=/yeu-thich" className="btn btn-primary">Đăng nhập</Link>
        </Empty>
      ) : products === null ? <Spinner /> : products.length === 0 ? (
        <Empty title="Bạn chưa lưu sản phẩm nào">
          <p className="muted">Bấm biểu tượng trái tim trên sản phẩm để lưu lại xem sau.</p>
          <Link to="/san-pham" className="btn btn-primary">Khám phá sản phẩm</Link>
        </Empty>
      ) : (
        <div className="grid-products">{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      )}
    </div>
  )
}
