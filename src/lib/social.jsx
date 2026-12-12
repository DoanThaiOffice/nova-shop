import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from './supabase'
import { useAuth } from './auth'
import { useToast } from './toast'

// Danh sách yêu thích của khách + điểm đánh giá trung bình của mọi sản phẩm
const SocialContext = createContext({ wish: new Set(), ratings: {}, toggleWish: () => {}, refreshRatings: () => {} })

export function SocialProvider({ children }) {
  const { user } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const [wish, setWish] = useState(new Set())
  const [ratings, setRatings] = useState({})

  const refreshRatings = useCallback(() => {
    supabase.from('product_ratings').select('*').then(({ data }) => {
      const m = {}
      ;(data || []).forEach((r) => { m[r.product_id] = { avg: Number(r.avg_rating), count: r.review_count } })
      setRatings(m)
    })
  }, [])

  useEffect(() => { refreshRatings() }, [refreshRatings])

  useEffect(() => {
    if (!user) { setWish(new Set()); return }
    supabase.from('wishlists').select('product_id').eq('user_id', user.id)
      .then(({ data }) => setWish(new Set((data || []).map((w) => w.product_id))))
  }, [user])

  const toggleWish = async (productId) => {
    if (!user) {
      toast('Đăng nhập để lưu sản phẩm yêu thích', 'error')
      nav(`/dang-nhap?next=${encodeURIComponent(window.location.hash.slice(1) || '/')}`)
      return
    }
    const has = wish.has(productId)
    const next = new Set(wish)
    has ? next.delete(productId) : next.add(productId)
    setWish(next)
    const { error } = has
      ? await supabase.from('wishlists').delete().eq('user_id', user.id).eq('product_id', productId)
      : await supabase.from('wishlists').insert({ user_id: user.id, product_id: productId })
    if (error) {
      setWish(wish)
      return toast('Không lưu được, vui lòng thử lại', 'error')
    }
    toast(has ? 'Đã bỏ khỏi danh sách yêu thích' : 'Đã thêm vào danh sách yêu thích')
  }

  return <SocialContext.Provider value={{ wish, ratings, toggleWish, refreshRatings }}>{children}</SocialContext.Provider>
}

export const useSocial = () => useContext(SocialContext)

export function Stars({ value = 0, size = 14 }) {
  return (
    <span className="stars" aria-label={`${value} trên 5 sao`} style={{ fontSize: size }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={value >= i ? 'on' : value >= i - 0.5 ? 'half' : ''}>★</span>
      ))}
    </span>
  )
}

export function HeartButton({ productId, className = '' }) {
  const { wish, toggleWish } = useSocial()
  const on = wish.has(productId)
  return (
    <button type="button" className={`heart ${on ? 'is-on' : ''} ${className}`} aria-pressed={on}
      aria-label={on ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'} title={on ? 'Bỏ yêu thích' : 'Yêu thích'}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleWish(productId) }}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8">
        <path d="M12 20.5s-7.5-4.6-9.3-9.5C1.4 7.4 3.7 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.5 0 5.8 3.4 4.5 7-1.8 4.9-9.3 9.5-9.3 9.5z" />
      </svg>
    </button>
  )
}
