import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import ProductCard from '../components/ProductCard'
import { Spinner, ProductImage } from '../components/UI'
import { SHOP } from '../config'
import { vnd, dateOnly } from '../lib/format'

const PRODUCT_FIELDS = 'id, name, slug, price, compare_price, images, product_variants(color, stock)'

export default function Home() {
  const { categories } = useOutletContext()
  const [featured, setFeatured] = useState(null)
  const [latest, setLatest] = useState([])
  const [posts, setPosts] = useState([])

  useEffect(() => {
    supabase.from('products').select(PRODUCT_FIELDS).eq('is_active', true).eq('is_featured', true)
      .order('created_at', { ascending: false }).limit(8)
      .then(({ data }) => setFeatured(data || []))
    supabase.from('products').select(PRODUCT_FIELDS).eq('is_active', true)
      .order('created_at', { ascending: false }).limit(8)
      .then(({ data }) => setLatest(data || []))
    supabase.from('posts').select('id, title, slug, excerpt, cover_url, created_at').eq('is_published', true)
      .order('created_at', { ascending: false }).limit(3)
      .then(({ data }) => setPosts(data || []))
  }, [])

  return (
    <>
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-text">
            <span className="eyebrow">Bộ sưu tập mới</span>
            <h1>Đồ cơ bản,<br /><em>chất lượng</em> không cơ bản.</h1>
            <p>{SHOP.slogan}. Chất liệu tốt, form chuẩn, giá hợp lý.</p>
            <div className="hero-cta">
              <Link to="/san-pham" className="btn btn-primary btn-lg">Mua sắm ngay</Link>
              <Link to="/bang-tin" className="btn btn-ghost btn-lg">Ưu đãi hôm nay</Link>
            </div>
          </div>
          <div className="hero-art" aria-hidden>
            <div className="hero-shape s1" />
            <div className="hero-shape s2" />
            <div className="hero-card">
              <span>Miễn phí ship</span>
              <strong>từ {vnd(SHOP.freeShipFrom)}</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="usp container">
        <div><b>60 ngày</b><span>Đổi trả miễn phí</span></div>
        <div><b>COD</b><span>Thanh toán khi nhận hàng</span></div>
        <div><b>2-4 ngày</b><span>Giao hàng toàn quốc</span></div>
        <div><b>{SHOP.hotline}</b><span>Hỗ trợ 8h - 22h</span></div>
      </section>

      {categories.length > 0 && (
        <section className="container section">
          <div className="section-head"><h2>Danh mục</h2></div>
          <div className="cat-grid">
            {categories.map((c, idx) => (
              <Link key={c.id} to={`/danh-muc/${c.slug}`} className={`cat-tile tone-${idx % 6}`}>
                {c.image_url && <img src={c.image_url} alt={c.name} />}
                <span>{c.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="container section">
        <div className="section-head">
          <h2>Sản phẩm nổi bật</h2>
          <Link to="/san-pham" className="link">Xem tất cả →</Link>
        </div>
        {featured === null ? <Spinner /> : (
          <div className="grid-products">
            {(featured.length ? featured : latest).map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        )}
      </section>

      <section className="banner container">
        <div>
          <h2>Thành viên NOVA</h2>
          <p>Đăng ký tài khoản để theo dõi đơn hàng và nhận ưu đãi riêng.</p>
        </div>
        <Link to="/dang-ky" className="btn btn-light btn-lg">Đăng ký miễn phí</Link>
      </section>

      {latest.length > 0 && (
        <section className="container section">
          <div className="section-head"><h2>Hàng mới về</h2></div>
          <div className="grid-products">
            {latest.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        </section>
      )}

      {posts.length > 0 && (
        <section className="container section">
          <div className="section-head">
            <h2>Bảng tin</h2>
            <Link to="/bang-tin" className="link">Tất cả bài viết →</Link>
          </div>
          <div className="grid-posts">
            {posts.map((p) => (
              <Link to={`/bang-tin/${p.slug}`} key={p.id} className="post-card">
                <ProductImage src={p.cover_url} name={p.title} />
                <div className="post-card-body">
                  <span className="muted small">{dateOnly(p.created_at)}</span>
                  <h3>{p.title}</h3>
                  <p className="muted">{p.excerpt}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
