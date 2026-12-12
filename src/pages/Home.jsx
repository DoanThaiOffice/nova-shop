import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import ProductCard from '../components/ProductCard'
import { Spinner, ProductImage } from '../components/UI'
import { BANNERS, SHOP } from '../config'
import { vnd, dateOnly, img } from '../lib/format'

const PRODUCT_FIELDS = 'id, name, slug, price, compare_price, images, category_id, is_featured, product_variants(id, color, size, stock)'

function Hero() {
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(false)
  const n = BANNERS.length
  const go = (d) => setI((x) => (x + d + n) % n)

  useEffect(() => {
    if (n < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const t = setTimeout(() => go(1), 6500)
    return () => clearTimeout(t)
  }, [i, paused, n]) // eslint-disable-line

  if (!n) return null
  return (
    <section className="hero" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} aria-roledescription="carousel">
      {BANNERS.map((b, idx) => (
        <div key={idx} className={`hero-slide ${idx === i ? 'is-active' : ''}`} aria-hidden={idx !== i}>
          <img src={img(b.image, 2000)} alt="" />
          <div className="container hero-copy">
            <h2>{b.title}</h2>
            <p>{b.text}</p>
            <Link to={b.link} className="btn btn-light btn-lg" tabIndex={idx === i ? 0 : -1}>{b.cta}</Link>
          </div>
        </div>
      ))}
      {n > 1 && (
        <div className="container hero-ctrl">
          <div className="hero-dots">
            {BANNERS.map((_, idx) => (
              <button key={idx} className={idx === i ? 'is-active' : ''} onClick={() => setI(idx)} aria-label={`Banner ${idx + 1}`} />
            ))}
          </div>
          <div className="hero-arrows">
            <button onClick={() => go(-1)} aria-label="Banner trước">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 6-6 6 6 6" /></svg>
            </button>
            <button onClick={() => go(1)} aria-label="Banner tiếp theo">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 6 6 6-6 6" /></svg>
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

function Rail({ children }) {
  const ref = useRef()
  const scroll = (d) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: 'smooth' })
  return (
    <div className="rail">
      <div className="rail-track" ref={ref}>{children}</div>
      <button className="rail-btn rail-prev" onClick={() => scroll(-1)} aria-label="Xem trước">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 6-6 6 6 6" /></svg>
      </button>
      <button className="rail-btn rail-next" onClick={() => scroll(1)} aria-label="Xem tiếp">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 6 6 6-6 6" /></svg>
      </button>
    </div>
  )
}

export default function Home() {
  const { categories } = useOutletContext()
  const [products, setProducts] = useState(null)
  const [latest, setLatest] = useState([])
  const [posts, setPosts] = useState([])
  const [tab, setTab] = useState('all')

  useEffect(() => {
    supabase.from('products').select(PRODUCT_FIELDS).eq('is_active', true)
      .order('is_featured', { ascending: false }).order('created_at', { ascending: false }).limit(24)
      .then(({ data }) => setProducts(data || []))
    supabase.from('products').select(PRODUCT_FIELDS).eq('is_active', true)
      .order('created_at', { ascending: false }).order('id', { ascending: false }).limit(10)
      .then(({ data }) => setLatest(data || []))
    supabase.from('posts').select('id, title, slug, excerpt, cover_url, created_at').eq('is_published', true)
      .order('created_at', { ascending: false }).limit(3)
      .then(({ data }) => setPosts(data || []))
  }, [])

  const all = products || []
  const bestTabs = categories.filter((c) => all.some((p) => p.category_id === c.id)).slice(0, 4)
  const best = (tab === 'all' ? all : all.filter((p) => p.category_id === tab)).slice(0, 8)
  const sport = categories.find((c) => c.slug === 'the-thao')
  const shirt = categories.find((c) => c.slug === 'ao-so-mi')

  return (
    <>
      <h1 className="sr-only">NOVA, thời trang mặc mỗi ngày</h1>
      <Hero />

      <section className="perks">
        <div className="container perks-inner">
          <div><b>Miễn phí giao hàng</b><span>Cho đơn từ {vnd(SHOP.freeShipFrom)}</span></div>
          <div><b>Đổi trả 60 ngày</b><span>Đổi size, đổi màu dễ dàng</span></div>
          <div><b>Thanh toán khi nhận</b><span>Kiểm tra hàng rồi mới trả tiền</span></div>
          <div><b>Hỗ trợ {SHOP.hotline}</b><span>8:00 – 22:00 mỗi ngày</span></div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="container block">
          <div className="block-head"><h2>Mua theo danh mục</h2></div>
          <div className="cats">
            {categories.map((c) => (
              <Link key={c.id} to={`/danh-muc/${c.slug}`} className="cat">
                <div className="cat-img">
                  {c.image_url ? <img src={img(c.image_url, 500)} alt="" loading="lazy" /> : <span>{c.name.charAt(0)}</span>}
                </div>
                <span className="cat-name">{c.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="container block">
        <div className="block-head">
          <h2>Bán chạy nhất</h2>
          <Link to="/san-pham" className="link-under">Xem tất cả</Link>
        </div>
        {bestTabs.length > 1 && (
          <div className="tabs-pill" role="tablist">
            <button role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'is-active' : ''} onClick={() => setTab('all')}>Tất cả</button>
            {bestTabs.map((c) => (
              <button role="tab" key={c.id} aria-selected={tab === c.id} className={tab === c.id ? 'is-active' : ''} onClick={() => setTab(c.id)}>{c.name}</button>
            ))}
          </div>
        )}
        {products === null ? <Spinner /> : (
          <div className="grid-products">{best.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        )}
      </section>

      {(sport || shirt) && (
        <section className="container block">
          <div className="duo">
            {[sport, shirt].filter(Boolean).map((c, idx) => (
              <Link key={c.id} to={`/danh-muc/${c.slug}`} className="duo-item">
                {c.image_url && <img src={img(c.image_url, 1200)} alt="" loading="lazy" />}
                <div className="duo-copy">
                  <h3>{idx === 0 ? 'Đồ tập cho mọi buổi chạy' : 'Sơ mi mặc cả tuần'}</h3>
                  <span className="btn btn-light">Xem {c.name.toLowerCase()}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {latest.length > 0 && (
        <section className="container block">
          <div className="block-head">
            <h2>Hàng mới về</h2>
            <Link to="/hang-moi" className="link-under">Xem tất cả</Link>
          </div>
          <Rail>{latest.map((p) => <div className="rail-item" key={p.id}><ProductCard p={p} /></div>)}</Rail>
        </section>
      )}

      {posts.length > 0 && (
        <section className="container block">
          <div className="block-head">
            <h2>Bảng tin</h2>
            <Link to="/bang-tin" className="link-under">Tất cả bài viết</Link>
          </div>
          <div className="grid-posts">
            {posts.map((p) => (
              <Link to={`/bang-tin/${p.slug}`} key={p.id} className="post">
                <div className="post-img"><ProductImage src={p.cover_url} name={p.title} w={700} /></div>
                <time className="muted small">{dateOnly(p.created_at)}</time>
                <h3>{p.title}</h3>
                <p className="muted">{p.excerpt}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  )
}
