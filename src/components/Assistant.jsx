import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { vnd, img, dateTime } from '../lib/format'
import { SHOP, ORDER_STATUS } from '../config'

// Trợ lý ảo NOVA: miễn phí, không dùng AI. Hiểu câu hỏi bằng từ khóa,
// tư vấn size theo bảng size, tìm sản phẩm, xem đơn hàng, trả lời chính sách,
// và chuyển sang Zalo / Messenger khi khách cần người thật.

const STORE_KEY = 'nova_assistant_v1'
const norm = (s = '') => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim()
const has = (t, words) => words.some((w) => new RegExp(`(^|[^a-z0-9])${w}([^a-z0-9]|$)`).test(t))

// Bảng size (giống bảng trên trang sản phẩm)
const SIZES = [
  { s: 'S', h: [155, 165], w: [48, 57] },
  { s: 'M', h: [165, 172], w: [57, 66] },
  { s: 'L', h: [172, 178], w: [66, 75] },
  { s: 'XL', h: [178, 185], w: [75, 85] },
]
const idxOf = (v, key) => {
  if (v < SIZES[0][key][0]) return 0
  const i = SIZES.findIndex((r) => v >= r[key][0] && v < r[key][1])
  return i === -1 ? SIZES.length : i // vượt XL
}
function adviseSize(h, w) {
  const hi = idxOf(h, 'h'), wi = idxOf(w, 'w')
  const i = Math.max(hi, wi)
  if (i >= SIZES.length) return { text: `Với ${h}cm, ${w}kg thì bạn hợp size XL trở lên. Mẫu XL của NOVA rộng tối đa khoảng 85kg, bạn nhắn nhân viên để được tư vấn mẫu form rộng nhé.`, size: 'XL' }
  const size = SIZES[i].s
  let note = 'Nếu thích mặc rộng thoải mái, bạn có thể tăng thêm 1 size.'
  if (Math.abs(hi - wi) >= 2) note = 'Chiều cao và cân nặng của bạn lệch nhau khá nhiều, bạn nên xem thêm số đo chi tiết trên trang sản phẩm hoặc hỏi nhân viên.'
  else if (hi !== wi) note = `Bạn nằm giữa size ${SIZES[Math.min(hi, wi)].s} và ${size}: chọn ${size} để mặc thoải mái, ${SIZES[Math.min(hi, wi)].s} nếu thích ôm người.`
  return { text: `Với ${h}cm và ${w}kg, NOVA gợi ý bạn mặc size ${size}. ${note}`, size }
}
// Đọc chiều cao, cân nặng từ câu: "1m70 65kg", "170cm 65 kg", "cao 1m7 nặng 60"
function parseBody(t, expectSize = false) {
  let h = null, w = null
  const m1 = t.match(/(?:^|[^0-9])1\s*m\s*(\d{1,2})(?![0-9])/)
  if (m1) h = 100 + Number(m1[1].padEnd(2, '0'))
  const m2 = t.match(/(?:^|[^0-9])(1[4-9]\d|20\d)\s*(?:cm)?(?![0-9])/)
  if (!h && m2) h = Number(m2[1])
  const m3 = t.match(/(\d{2,3})\s*(?:kg|ky|ki|can)(?![a-z])/) || t.match(/nang\s*(\d{2,3})/)
  if (m3) w = Number(m3[1])
  // Vừa hỏi size mà khách chỉ gõ 2 số: "170 65"
  if (expectSize && (!h || !w)) {
    const nums = (t.match(/\d+(?:[.,]\d+)?/g) || []).map((x) => Number(x.replace(',', '.')))
    if (nums.length >= 2) {
      const [a, b] = nums
      const toCm = (x) => (x < 3 ? Math.round(x * 100) : x)
      if (toCm(a) >= 130) { h = h || toCm(a); w = w || b } else if (toCm(b) >= 130) { h = h || toCm(b); w = w || a }
    }
  }
  return { h: h && h >= 130 && h <= 215 ? h : null, w: w && w >= 30 && w <= 160 ? w : null }
}

const QUICK = [
  ['size', 'Tư vấn chọn size'],
  ['search', 'Tìm sản phẩm'],
  ['orders', 'Đơn hàng của tôi'],
  ['ship', 'Giao hàng'],
  ['return', 'Đổi trả'],
  ['promo', 'Ưu đãi'],
  ['human', 'Chat với nhân viên'],
]

const hello = () => ({ from: 'bot', text: `Chào bạn, mình là trợ lý của ${SHOP.name}. Bạn cần mình giúp gì nào?`, chips: QUICK.map(([k]) => k) })

function load() {
  try { const v = JSON.parse(sessionStorage.getItem(STORE_KEY)); if (Array.isArray(v) && v.length) return v } catch {}
  return [hello()]
}

const Icon = {
  chat: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" /></svg>,
  close: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>,
  send: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>,
  reset: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>,
}

function SizeForm({ onSubmit }) {
  const [h, setH] = useState('')
  const [w, setW] = useState('')
  return (
    <form className="as-size" onSubmit={(e) => { e.preventDefault(); if (h && w) onSubmit(Number(h), Number(w)) }}>
      <label><span>Chiều cao (cm)</span><input type="number" inputMode="numeric" min={130} max={210} required value={h} onChange={(e) => setH(e.target.value)} placeholder="170" /></label>
      <label><span>Cân nặng (kg)</span><input type="number" inputMode="numeric" min={35} max={150} required value={w} onChange={(e) => setW(e.target.value)} placeholder="65" /></label>
      <button className="btn btn-primary btn-sm">Gợi ý size</button>
    </form>
  )
}

export default function Assistant() {
  const loc = useLocation()
  const nav = useNavigate()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState(load)
  const [text, setText] = useState('')
  const [typing, setTyping] = useState(false)
  const catalog = useRef(null)
  const listRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => { try { sessionStorage.setItem(STORE_KEY, JSON.stringify(msgs.slice(-40))) } catch {} }, [msgs])
  useEffect(() => { if (open) { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }) } }, [msgs, open, typing])
  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 50) }, [open])
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  const push = (...m) => setMsgs((x) => [...x, ...m])
  const reply = async (fn) => {
    setTyping(true)
    await new Promise((r) => setTimeout(r, 350))
    try { push(...[].concat(await fn())) } catch { push({ from: 'bot', text: 'Xin lỗi, mình chưa lấy được thông tin. Bạn thử lại sau ít phút hoặc chat với nhân viên nhé.', chips: ['human'] }) }
    setTyping(false)
  }

  const getCatalog = async () => {
    if (catalog.current) return catalog.current
    const { data } = await supabase.from('products').select('id, name, slug, price, compare_price, images, categories(name)').eq('is_active', true).limit(300)
    catalog.current = (data || []).map((p) => ({ ...p, key: norm(`${p.name} ${p.categories?.name || ''}`) }))
    return catalog.current
  }
  const search = async (q) => {
    const words = norm(q).split(' ').filter((w) => w.length > 1 && !['tim', 'mua', 'cho', 'toi', 'minh', 'co', 'khong', 'ko', 'can', 'muon', 'xem', 'san', 'pham', 'shop', 'nao', 'gi', 'ban', 'em', 'anh', 'chi', 'oi', 'a', 'la'].includes(w))
    if (!words.length) return []
    const all = await getCatalog()
    return all.map((p) => ({ p, score: words.filter((w) => p.key.includes(w)).length }))
      .filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 4).map((x) => x.p)
  }

  const answer = {
    size: () => ({ from: 'bot', text: 'Bạn cho mình xin chiều cao và cân nặng nhé (hoặc gõ dạng "1m70 65kg").', form: 'size' }),
    search: () => ({ from: 'bot', text: 'Bạn muốn tìm gì? Gõ tên hoặc loại sản phẩm, ví dụ "áo thun đen", "quần short".' }),
    ship: () => ({ from: 'bot', text: `${SHOP.name} giao hàng toàn quốc trong ${SHOP.deliveryDays}. Phí giao hàng ${vnd(SHOP.shippingFee)}, miễn phí cho đơn từ ${vnd(SHOP.freeShipFrom)}. Bạn được kiểm tra hàng trước khi thanh toán.`, chips: ['return', 'orders', 'human'] }),
    return: () => ({ from: 'bot', text: `Bạn được đổi size, đổi màu miễn phí trong ${SHOP.returnDays} ngày kể từ khi nhận hàng, với điều kiện sản phẩm còn tem mác và chưa qua giặt. Bạn nhắn nhân viên kèm mã đơn để được hỗ trợ đổi nhé.`, chips: ['orders', 'human'] }),
    pay: () => ({ from: 'bot', text: 'Shop nhận thanh toán khi nhận hàng (COD) hoặc chuyển khoản ngân hàng. Bạn chọn cách thanh toán ở bước đặt hàng.', chips: ['ship', 'promo'] }),
    promo: () => ({ from: 'bot', text: 'Các sản phẩm đang giảm giá nằm ở mục Ưu đãi. Nếu có mã giảm giá, bạn nhập mã ở bước thanh toán, số tiền giảm được tính tự động.', links: [['/uu-dai', 'Xem sản phẩm ưu đãi']] }),
    human: () => {
      const links = []
      if (SHOP.zalo) links.push([SHOP.zalo, 'Chat qua Zalo', 'zalo'])
      if (SHOP.messenger) links.push([SHOP.messenger, 'Chat qua Messenger', 'messenger'])
      links.push([`tel:${SHOP.hotline.replace(/\s/g, '')}`, `Gọi ${SHOP.hotline}`, 'tel'])
      return { from: 'bot', text: `Nhân viên ${SHOP.name} hỗ trợ từ ${SHOP.hours}. Bạn chọn cách liên hệ bên dưới nhé.`, ext: links }
    },
    orders: async (code) => {
      if (!user) return { from: 'bot', text: 'Bạn đăng nhập để mình xem được đơn hàng của bạn nhé.', links: [['/dang-nhap', 'Đăng nhập']], chips: ['human'] }
      let q = supabase.from('orders').select('id, code, status, total, created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(3)
      if (code) q = supabase.from('orders').select('id, code, status, total, created_at').eq('user_id', user.id).ilike('code', code)
      const { data, error } = await q
      if (error) throw error
      if (!data?.length) return { from: 'bot', text: code ? `Mình không tìm thấy đơn ${code.toUpperCase()} trong tài khoản của bạn.` : 'Bạn chưa có đơn hàng nào.', chips: ['search', 'human'] }
      return { from: 'bot', text: code ? 'Đây là đơn của bạn:' : 'Đây là các đơn gần nhất của bạn:', orders: data }
    },
  }

  const handle = async (raw) => {
    const t = norm(raw)
    const last = [...msgs].reverse().find((m) => m.from === 'bot')
    const body = parseBody(t, last?.form === 'size')
    const code = raw.match(/DH[\w-]{4,}/i)?.[0]
    if (body.h && body.w) return reply(() => { const r = adviseSize(body.h, body.w); return { from: 'bot', text: r.text, links: [[`/san-pham?size=${r.size}`, `Xem sản phẩm có size ${r.size}`]] } })
    if (code || has(t, ['don', 'don hang', 'ma don', 'kiem tra don', 'theo doi'])) return reply(() => answer.orders(code))
    if (has(t, ['size', 'kich thuoc', 'kich co', 'mac vua', 'mac size', 'chon size', 'form'])) return reply(answer.size)
    if (has(t, ['thanh toan', 'chuyen khoan', 'cod', 'tra tien', 'tra gop'])) return reply(answer.pay)
    if (has(t, ['doi', 'doi tra', 'tra hang', 'tra lai', 'hoan', 'hoan tien', 'bao hanh'])) return reply(answer.return)
    if (has(t, ['giao', 'ship', 'van chuyen', 'bao lau', 'phi ship', 'nhan hang', 'mien phi'])) return reply(answer.ship)
    if (has(t, ['ma giam', 'giam gia', 'voucher', 'khuyen mai', 'uu dai', 'sale', 'coupon', 'code'])) return reply(answer.promo)
    if (has(t, ['nhan vien', 'tu van vien', 'nguoi that', 'zalo', 'messenger', 'facebook', 'goi', 'hotline', 'lien he', 'sdt'])) return reply(answer.human)
    if (has(t, ['chao', 'hello', 'hi', 'alo', 'xin chao'])) return reply(() => hello())
    if (has(t, ['cam on', 'thanks', 'thank', 'ok', 'oke'])) return reply(() => ({ from: 'bot', text: 'Không có gì ạ. Bạn cần gì thêm cứ nhắn mình nhé!', chips: ['search', 'size'] }))
    return reply(async () => {
      const found = await search(raw)
      if (found.length) return { from: 'bot', text: `Mình tìm được ${found.length} sản phẩm phù hợp:`, products: found }
      return { from: 'bot', text: 'Mình chưa hiểu ý bạn lắm. Bạn chọn một chủ đề bên dưới, hoặc chat trực tiếp với nhân viên nhé.', chips: ['search', 'size', 'orders', 'human'] }
    })
  }

  const send = (e) => {
    e?.preventDefault()
    const v = text.trim()
    if (!v || typing) return
    push({ from: 'me', text: v })
    setText('')
    handle(v)
  }
  const chip = (k) => {
    if (typing) return
    push({ from: 'me', text: QUICK.find((q) => q[0] === k)?.[1] || k })
    reply(() => answer[k]())
  }
  const reset = () => { setMsgs([hello()]); setTyping(false) }
  const go = (to) => { nav(to); if (window.innerWidth < 640) setOpen(false) }

  const lifted = useMemo(() => /^\/san-pham\/[^/]+/.test(loc.pathname), [loc.pathname])
  if (loc.pathname.startsWith('/admin')) return null

  return (
    <>
      <button type="button" className={`as-fab ${lifted ? 'is-lifted' : ''} ${open ? 'is-hidden' : ''}`} onClick={() => setOpen(true)} aria-label="Mở trợ lý hỗ trợ" aria-expanded={open}>
        {Icon.chat}<span>Hỗ trợ</span>
      </button>

      {open && (
        <section className="as-panel" role="dialog" aria-modal="false" aria-label={`Trợ lý ${SHOP.name}`}>
          <header className="as-head">
            <span className="as-avatar" aria-hidden="true">N</span>
            <div className="grow">
              <b>Trợ lý {SHOP.name}</b>
              <span className="tiny">Thường trả lời ngay</span>
            </div>
            <button type="button" className="as-icon" onClick={reset} aria-label="Bắt đầu lại cuộc trò chuyện" title="Bắt đầu lại">{Icon.reset}</button>
            <button type="button" className="as-icon" onClick={() => setOpen(false)} aria-label="Đóng trợ lý" title="Đóng (Esc)">{Icon.close}</button>
          </header>

          <div className="as-list" ref={listRef} aria-live="polite">
            {msgs.map((m, i) => (
              <div key={i} className={`as-msg ${m.from === 'me' ? 'is-me' : ''}`}>
                <div className="as-bubble">{m.text}</div>

                {m.form === 'size' && i === msgs.length - 1 && (
                  <SizeForm onSubmit={(h, w) => { push({ from: 'me', text: `${h}cm, ${w}kg` }); reply(() => { const r = adviseSize(h, w); return { from: 'bot', text: r.text, links: [[`/san-pham?size=${r.size}`, `Xem sản phẩm có size ${r.size}`]] } }) }} />
                )}

                {m.products && (
                  <div className="as-products">
                    {m.products.map((p) => (
                      <button type="button" key={p.id} className="as-prod" onClick={() => go(`/san-pham/${p.slug}`)}>
                        {p.images?.[0] ? <img src={img(p.images[0], 160)} alt="" loading="lazy" /> : <span className="as-prod-ph" aria-hidden="true">{p.name[0]}</span>}
                        <span className="as-prod-info"><b>{p.name}</b><span>{vnd(p.price)}{p.compare_price > p.price && <s>{vnd(p.compare_price)}</s>}</span></span>
                      </button>
                    ))}
                  </div>
                )}

                {m.orders && (
                  <div className="as-orders">
                    {m.orders.map((o) => (
                      <button type="button" key={o.id} className="as-order" onClick={() => go(`/don-hang/${o.id}`)}>
                        <span><b>{o.code}</b><span className="tiny">{dateTime(o.created_at)}</span></span>
                        <span className="as-order-r"><span className={`as-st st-${o.status}`}>{ORDER_STATUS[o.status]?.label}</span><b>{vnd(o.total)}</b></span>
                      </button>
                    ))}
                  </div>
                )}

                {(m.links || m.ext) && (
                  <div className="as-actions">
                    {m.links?.map(([to, label]) => <button type="button" key={to} className="btn btn-ghost btn-sm" onClick={() => go(to)}>{label}</button>)}
                    {m.ext?.map(([href, label, kind]) => <a key={href} className={`btn btn-sm ${kind === 'tel' ? 'btn-ghost' : 'btn-primary'} as-ext-${kind}`} href={href} target={kind === 'tel' ? undefined : '_blank'} rel="noreferrer">{label}</a>)}
                  </div>
                )}

                {m.chips && i === msgs.length - 1 && !typing && (
                  <div className="as-chips">
                    {m.chips.map((k) => <button type="button" key={k} onClick={() => chip(k)}>{QUICK.find((q) => q[0] === k)?.[1]}</button>)}
                  </div>
                )}
              </div>
            ))}
            {typing && <div className="as-msg"><div className="as-bubble as-typing" aria-label="Đang trả lời"><i /><i /><i /></div></div>}
          </div>

          <form className="as-input" onSubmit={send}>
            <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} placeholder="Nhập câu hỏi, ví dụ: 1m70 65kg mặc size gì?" aria-label="Nhập câu hỏi" maxLength={200} />
            <button type="submit" className="as-send" disabled={!text.trim() || typing} aria-label="Gửi">{Icon.send}</button>
          </form>
        </section>
      )}
    </>
  )
}
