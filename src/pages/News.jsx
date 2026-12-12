import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { dateOnly } from '../lib/format'
import { Spinner, Empty, ProductImage } from '../components/UI'

export default function News() {
  const [posts, setPosts] = useState(null)
  useEffect(() => {
    supabase.from('posts').select('id, title, slug, excerpt, cover_url, created_at').eq('is_published', true)
      .order('created_at', { ascending: false })
      .then(({ data }) => setPosts(data || []))
  }, [])

  return (
    <div className="container section">
      <h1>Bảng tin</h1>
      <p className="muted">Tin tức, khuyến mãi và chính sách mới nhất.</p>
      {posts === null ? <Spinner /> : posts.length === 0 ? <Empty title="Chưa có bài viết" /> : (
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
      )}
    </div>
  )
}

export function NewsDetail() {
  const { slug } = useParams()
  const [p, setP] = useState(undefined)
  useEffect(() => {
    supabase.from('posts').select('*').eq('slug', slug).eq('is_published', true).maybeSingle().then(({ data }) => setP(data))
  }, [slug])

  if (p === undefined) return <Spinner page />
  if (!p) return <Empty title="Không tìm thấy bài viết"><Link to="/bang-tin" className="btn btn-ghost">Về bảng tin</Link></Empty>

  return (
    <article className="container section narrow article">
      <Link to="/bang-tin" className="link small">← Bảng tin</Link>
      <h1>{p.title}</h1>
      <p className="muted">{dateOnly(p.created_at)}</p>
      {p.cover_url && <img className="article-cover" src={p.cover_url} alt={p.title} />}
      {p.excerpt && <p className="lead">{p.excerpt}</p>}
      {(p.content || '').split('\n').map((line, i) => (line.trim() ? <p key={i}>{line}</p> : null))}
    </article>
  )
}
