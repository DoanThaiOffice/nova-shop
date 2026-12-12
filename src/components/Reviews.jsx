import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { useSocial, Stars } from '../lib/social'
import { dateOnly } from '../lib/format'

const LABELS = ['', 'Rất tệ', 'Chưa hài lòng', 'Bình thường', 'Hài lòng', 'Rất hài lòng']

function StarInput({ value, onChange }) {
  const [hover, setHover] = useState(0)
  return (
    <div className="star-input" role="radiogroup" aria-label="Chọn số sao" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i} sao`}
          className={(hover || value) >= i ? 'on' : ''} onMouseEnter={() => setHover(i)} onClick={() => onChange(i)}>★</button>
      ))}
      <span className="muted small">{LABELS[hover || value] || 'Chọn số sao'}</span>
    </div>
  )
}

export default function Reviews({ productId }) {
  const { user } = useAuth()
  const toast = useToast()
  const { refreshRatings } = useSocial()
  const [list, setList] = useState(null)
  const [filter, setFilter] = useState(0)
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = () =>
    supabase.from('reviews').select('*').eq('product_id', productId).order('created_at', { ascending: false })
      .then(({ data }) => setList(data || []))
  useEffect(() => { load() }, [productId]) // eslint-disable-line

  if (list === null) return null
  const visible = list.filter((r) => r.is_visible)
  const mine = user ? list.find((r) => r.user_id === user.id) : null
  const avg = visible.length ? visible.reduce((s, r) => s + r.rating, 0) / visible.length : 0
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: visible.filter((r) => r.rating === n).length }))
  const shown = filter ? visible.filter((r) => r.rating === filter) : visible

  const submit = async (e) => {
    e.preventDefault()
    if (!form.rating) return toast('Vui lòng chọn số sao', 'error')
    setBusy(true)
    const { error } = await supabase.rpc('submit_review', { p_product_id: productId, p_rating: form.rating, p_content: form.content })
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    toast(mine ? 'Đã cập nhật đánh giá' : 'Cảm ơn bạn đã đánh giá')
    setForm(null)
    load()
    refreshRatings()
  }

  const remove = async () => {
    if (!confirm('Xóa đánh giá của bạn?')) return
    const { error } = await supabase.from('reviews').delete().eq('id', mine.id)
    if (error) return toast(errMsg(error), 'error')
    load()
    refreshRatings()
  }

  return (
    <section className="block reviews" id="danh-gia">
      <div className="block-head"><h2>Đánh giá sản phẩm</h2></div>
      <div className="rv-layout">
        <div className="rv-summary">
          {visible.length ? (
            <>
              <div className="rv-score"><b>{avg.toFixed(1)}</b><span>/5</span></div>
              <Stars value={avg} size={18} />
              <p className="muted small">{visible.length} đánh giá từ khách đã mua</p>
              <ul className="rv-dist">
                {dist.map((d) => (
                  <li key={d.n}>
                    <button type="button" className={filter === d.n ? 'is-active' : ''} onClick={() => setFilter(filter === d.n ? 0 : d.n)}>
                      <span>{d.n} ★</span>
                      <span className="rv-bar"><span style={{ width: `${(d.c / visible.length) * 100}%` }} /></span>
                      <span className="muted">{d.c}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : <p className="muted">Chưa có đánh giá nào cho sản phẩm này.</p>}

          {!user ? (
            <p className="small"><Link className="link" to={`/dang-nhap?next=${encodeURIComponent(window.location.hash.slice(1))}`}>Đăng nhập</Link> để đánh giá sản phẩm bạn đã mua.</p>
          ) : !form && (
            <button className="btn btn-ghost btn-block" onClick={() => setForm({ rating: mine?.rating || 0, content: mine?.content || '' })}>
              {mine ? 'Sửa đánh giá của bạn' : 'Viết đánh giá'}
            </button>
          )}

          {form && (
            <form className="rv-form stack" onSubmit={submit}>
              <StarInput value={form.rating} onChange={(rating) => setForm({ ...form, rating })} />
              <textarea rows={4} maxLength={2000} placeholder="Chất liệu, form dáng, size có vừa không..." value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} aria-label="Nội dung đánh giá" />
              <div className="row-gap">
                <button className="btn btn-primary" disabled={busy}>{busy ? 'Đang gửi...' : mine ? 'Lưu đánh giá' : 'Gửi đánh giá'}</button>
                <button type="button" className="btn btn-ghost" onClick={() => setForm(null)}>Hủy</button>
              </div>
              <p className="muted tiny">Chỉ khách đã nhận hàng thành công mới gửi được đánh giá.</p>
            </form>
          )}
        </div>

        <div className="rv-list">
          {filter > 0 && (
            <p className="small">Đang xem đánh giá {filter} sao. <button className="link-btn" onClick={() => setFilter(0)}>Xem tất cả</button></p>
          )}
          {shown.map((r) => (
            <article key={r.id} className="rv-item">
              <div className="rv-head">
                <b>{r.reviewer_name}</b>
                <Stars value={r.rating} size={13} />
              </div>
              <div className="muted tiny">
                {dateOnly(r.created_at)}{r.size_bought && <> · Đã mua: {r.size_bought}</>}
              </div>
              {r.content && <p>{r.content}</p>}
              {mine && r.id === mine.id && <button className="link-btn small" onClick={remove}>Xóa đánh giá</button>}
            </article>
          ))}
          {mine && !mine.is_visible && <p className="muted small">Đánh giá của bạn đang bị ẩn bởi quản trị viên.</p>}
        </div>
      </div>
    </section>
  )
}
