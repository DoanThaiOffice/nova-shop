import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useToast } from '../lib/toast'
import { dateTime } from '../lib/format'
import { Spinner, Empty, Modal, Field, ProductImage } from '../components/UI'
import { Ic, SearchBox, StockPill, PageHead } from './ui'

const MODES = {
  add: { label: 'Nhập kho', icon: Ic.in, reasons: ['Nhập hàng từ nhà cung cấp', 'Khách trả hàng', 'Chuyển kho đến', 'Khác'] },
  remove: { label: 'Xuất kho', icon: Ic.out, reasons: ['Hàng lỗi, hư hỏng', 'Bán tại cửa hàng', 'Tặng, khuyến mãi', 'Chuyển kho đi', 'Khác'] },
  set: { label: 'Kiểm kê', icon: Ic.check, reasons: ['Kiểm kê định kỳ', 'Điều chỉnh sai lệch', 'Khác'] },
}
const LOW = 10

function AdjustModal({ target, onClose, onDone }) {
  const toast = useToast()
  const [mode, setMode] = useState(target.mode || 'add')
  const [qty, setQty] = useState(mode === 'set' ? target.v.stock : 1)
  const [reason, setReason] = useState(MODES[target.mode || 'add'].reasons[0])
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const v = target.v
  const n = Math.max(0, Number(qty) || 0)
  const after = mode === 'add' ? v.stock + n : mode === 'remove' ? v.stock - n : n

  const pick = (m) => { setMode(m); setReason(MODES[m].reasons[0]); setQty(m === 'set' ? v.stock : 1) }

  const submit = async (e) => {
    e.preventDefault()
    if (after < 0) return toast(`Chỉ còn ${v.stock} sản phẩm, không thể xuất ${n}`, 'error')
    if (mode !== 'set' && n === 0) return toast('Nhập số lượng lớn hơn 0', 'error')
    setBusy(true)
    const { error } = await supabase.rpc('adjust_stock', { p_variant_id: v.id, p_mode: mode, p_qty: n, p_reason: reason, p_note: note })
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    toast(`${MODES[mode].label}: ${v.product} (${v.color} / ${v.size}) còn ${after}`)
    onDone()
    onClose()
  }

  return (
    <Modal title="Điều chỉnh tồn kho" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="adj-head">
          <ProductImage src={v.image} name={v.product} className="cell-thumb" w={120} />
          <div>
            <b>{v.product}</b>
            <div className="small muted">{v.color} / {v.size}{v.sku && ` · ${v.sku}`}</div>
          </div>
        </div>
        <div className="seg seg-block" role="tablist">
          {Object.entries(MODES).map(([k, m]) => (
            <button type="button" key={k} role="tab" aria-selected={mode === k} className={mode === k ? 'is-active' : ''} onClick={() => pick(k)}>{m.icon}{m.label}</button>
          ))}
        </div>
        <div className="form-grid">
          <Field label={mode === 'set' ? 'Số lượng thực tế đếm được' : 'Số lượng'}>
            <input type="number" min={0} autoFocus value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <Field label="Lý do">
            <select value={reason} onChange={(e) => setReason(e.target.value)}>
              {MODES[mode].reasons.map((r) => <option key={r}>{r}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Ghi chú" hint="Ví dụ: số phiếu nhập, tên nhà cung cấp"><input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <div className="adj-preview">
          <span>Hiện tại <b>{v.stock}</b></span>
          <span className="adj-arrow">→</span>
          <span>Sau điều chỉnh <b className={after < 0 ? 'text-sale' : ''}>{after}</b></span>
          <span className={`adj-delta ${after - v.stock > 0 ? 'up' : after - v.stock < 0 ? 'down' : ''}`}>{after - v.stock > 0 ? '+' : ''}{after - v.stock}</span>
        </div>
        <button className="btn btn-primary btn-lg" disabled={busy || after < 0}>{busy ? 'Đang lưu' : `Xác nhận ${MODES[mode].label.toLowerCase()}`}</button>
      </form>
    </Modal>
  )
}

function History({ variantFilter }) {
  const [rows, setRows] = useState(null)
  const [type, setType] = useState('all')
  useEffect(() => {
    let q = supabase.from('stock_movements')
      .select('id, change, stock_after, reason, note, created_at, order_id, product_variants(color, size), products(name), profiles:created_by(full_name, email)')
      .order('created_at', { ascending: false }).limit(200)
    if (variantFilter) q = q.eq('variant_id', variantFilter)
    q.then(({ data, error }) => setRows(error ? [] : data || []))
  }, [variantFilter])
  if (rows === null) return <Spinner />
  const shown = rows.filter((r) => type === 'all' || (type === 'in' && r.change > 0) || (type === 'out' && r.change < 0) || (type === 'order' && r.order_id))
  return (
    <>
      <div className="seg-tabs">
        {[['all', 'Tất cả'], ['in', 'Nhập vào'], ['out', 'Xuất ra'], ['order', 'Do đơn hàng']].map(([k, l]) => (
          <button key={k} className={type === k ? 'is-active' : ''} onClick={() => setType(k)}>{l}</button>
        ))}
      </div>
      {shown.length === 0 ? <Empty title="Chưa có lịch sử kho">
        <p className="muted small">Lịch sử bắt đầu ghi từ khi bạn chạy file <code>v3-inventory.sql</code>.</p>
      </Empty> : (
        <div className="card table-wrap">
          <table className="table table-rich">
            <thead><tr><th>Thời gian</th><th>Sản phẩm</th><th>Lý do</th><th className="num">Thay đổi</th><th className="num">Tồn sau</th><th>Người thực hiện</th></tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td className="small muted nowrap">{dateTime(r.created_at)}</td>
                  <td><b className="small">{r.products?.name}</b><div className="tiny muted">{r.product_variants ? `${r.product_variants.color} / ${r.product_variants.size}` : 'Phân loại đã xóa'}</div></td>
                  <td className="small">
                    {r.order_id ? <Link className="link" to={`/admin/don-hang/${r.order_id}`}>{r.reason}</Link> : r.reason}
                    {r.note && <div className="tiny muted">{r.note}</div>}
                  </td>
                  <td className="num"><span className={`delta ${r.change > 0 ? 'up' : 'down'}`}>{r.change > 0 ? '+' : ''}{r.change}</span></td>
                  <td className="num"><b>{r.stock_after}</b></td>
                  <td className="small">{r.profiles?.full_name || r.profiles?.email || <span className="muted">{r.order_id ? 'Khách đặt hàng' : 'Hệ thống'}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

export default function Inventory() {
  const [params, setParams] = useSearchParams()
  const [rows, setRows] = useState(null)
  const [q, setQ] = useState(params.get('q') || '')
  const [filter, setFilter] = useState('all')
  const [adjust, setAdjust] = useState(null)
  const [open, setOpen] = useState(() => new Set())
  const toggleOpen = (id) => setOpen((o) => { const n = new Set(o); n.has(id) ? n.delete(id) : n.add(id); return n })
  const tab = params.get('tab') === 'lich-su' ? 'history' : 'stock'

  const load = () =>
    supabase.from('product_variants').select('id, color, size, stock, sku, product_id, products(id, name, images, is_active)')
      .order('product_id').order('id')
      .then(({ data }) => setRows(data || []))
  useEffect(() => { load() }, [])

  const flat = useMemo(() => (rows || []).map((v) => ({ ...v, product: v.products?.name || '', image: v.products?.images?.[0] })), [rows])
  const stats = useMemo(() => ({
    skus: flat.length,
    units: flat.reduce((s, v) => s + v.stock, 0),
    low: flat.filter((v) => v.stock > 0 && v.stock < LOW).length,
    out: flat.filter((v) => v.stock <= 0).length,
  }), [flat])

  const groups = useMemo(() => {
    const k = q.toLowerCase()
    const list = flat.filter((v) => {
      if (k && !`${v.product} ${v.color} ${v.size} ${v.sku || ''}`.toLowerCase().includes(k)) return false
      if (filter === 'low') return v.stock > 0 && v.stock < LOW
      if (filter === 'out') return v.stock <= 0
      return true
    })
    const m = new Map()
    list.forEach((v) => {
      if (!m.has(v.product_id)) m.set(v.product_id, { id: v.product_id, name: v.product, image: v.image, items: [] })
      m.get(v.product_id).items.push(v)
    })
    return [...m.values()]
  }, [flat, q, filter])

  const autoOpen = !!q.trim() || filter !== 'all'
  const allOpen = groups.length > 0 && groups.every((g) => open.has(g.id))
  const setTab = (t) => { const n = new URLSearchParams(params); t === 'history' ? n.set('tab', 'lich-su') : n.delete('tab'); setParams(n) }

  return (
    <div>
      <PageHead title="Tồn kho" sub="Mọi thay đổi số lượng đều được ghi vào lịch sử kho. Đơn hàng tự động trừ và hoàn kho." />

      <div className="kpis kpis-sm">
        <div className="kpi"><span className="kpi-label">Phân loại (SKU)</span><b className="kpi-value">{stats.skus}</b></div>
        <div className="kpi"><span className="kpi-label">Tổng số lượng trong kho</span><b className="kpi-value">{stats.units.toLocaleString('vi-VN')}</b></div>
        <button className={`kpi kpi-btn ${filter === 'low' ? 'is-active' : ''}`} onClick={() => { setTab('stock'); setFilter(filter === 'low' ? 'all' : 'low') }}>
          <span className="kpi-label">Sắp hết (dưới {LOW})</span><b className="kpi-value text-warn">{stats.low}</b>
        </button>
        <button className={`kpi kpi-btn ${filter === 'out' ? 'is-active' : ''}`} onClick={() => { setTab('stock'); setFilter(filter === 'out' ? 'all' : 'out') }}>
          <span className="kpi-label">Hết hàng</span><b className="kpi-value text-sale">{stats.out}</b>
        </button>
      </div>

      <div className="tabs-line">
        <button className={tab === 'stock' ? 'is-active' : ''} onClick={() => setTab('stock')}>{Ic.box} Số lượng tồn</button>
        <button className={tab === 'history' ? 'is-active' : ''} onClick={() => setTab('history')}>{Ic.history} Lịch sử nhập / xuất</button>
      </div>

      {tab === 'history' ? <History /> : (
        <>
          <div className="toolbar">
            <SearchBox value={q} onChange={setQ} placeholder="Tìm theo tên, màu, size, SKU" />
            <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Lọc tồn kho">
              <option value="all">Tất cả</option>
              <option value="low">Sắp hết (dưới {LOW})</option>
              <option value="out">Hết hàng</option>
            </select>
            {!autoOpen && groups.length > 0 && (
              <button type="button" className="btn btn-ghost" onClick={() => setOpen(allOpen ? new Set() : new Set(groups.map((g) => g.id)))}>{allOpen ? 'Thu gọn tất cả' : 'Mở tất cả'}</button>
            )}
          </div>
          {rows === null ? <Spinner /> : groups.length === 0 ? <Empty title="Không có phân loại phù hợp" /> : (
            <div className="inv-groups">
              {groups.map((g) => {
                const total = g.items.reduce((s, v) => s + v.stock, 0)
                const low = g.items.filter((v) => v.stock > 0 && v.stock < LOW).length
                const out = g.items.filter((v) => v.stock <= 0).length
                const colors = [...new Set(g.items.map((v) => v.color))]
                const sizes = [...new Set(g.items.map((v) => v.size))]
                const isOpen = autoOpen || open.has(g.id)
                return (
                  <section key={g.id} className={`inv-group ${isOpen ? 'is-open' : ''}`}>
                    <div className="inv-group-head">
                      <button type="button" className="inv-toggle" onClick={() => toggleOpen(g.id)} aria-expanded={isOpen}>
                        <ProductImage src={g.image} name={g.name} className="cell-thumb" w={120} />
                        <span className="grow">
                          <b>{g.name}</b>
                          <span className="tiny muted">{colors.length} màu ({colors.join(', ')}) · size {sizes.join(', ')}</span>
                        </span>
                        <span className="inv-sum">
                          {out > 0 && <span className="stock-pill out"><b>{out}</b><span className="stock-text">hết hàng</span></span>}
                          {low > 0 && <span className="stock-pill low"><b>{low}</b><span className="stock-text">sắp hết</span></span>}
                          <span className="inv-total"><b>{total.toLocaleString('vi-VN')}</b><span className="tiny muted">sản phẩm</span></span>
                        </span>
                        <svg className="inv-chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                      </button>
                    </div>
                    {isOpen && (
                      <table className="table inv-table">
                        <tbody>
                          {g.items.map((v) => (
                            <tr key={v.id}>
                              <td className="inv-var"><b>{v.color}</b> / {v.size}{v.sku && <span className="tiny muted"> · {v.sku}</span>}</td>
                              <td><StockPill n={v.stock} low={LOW} /></td>
                              <td className="inv-act">
                                <div className="btn-group" role="group" aria-label={`Điều chỉnh ${v.color} / ${v.size}`}>
                                  <button className="bg-in" onClick={() => setAdjust({ v, mode: 'add' })}>{Ic.in}Nhập</button>
                                  <button className="bg-out" onClick={() => setAdjust({ v, mode: 'remove' })} disabled={v.stock <= 0}>{Ic.out}Xuất</button>
                                  <button className="bg-set" onClick={() => setAdjust({ v, mode: 'set' })}>{Ic.check}Kiểm kê</button>
                                </div>
                              </td>
                            </tr>
                          ))}
                          <tr className="inv-foot"><td colSpan={3}><Link to={`/admin/san-pham/${g.id}`} className="link small">{Ic.edit} Sửa sản phẩm, thêm màu hoặc size</Link></td></tr>
                        </tbody>
                      </table>
                    )}
                  </section>
                )
              })}
            </div>
          )}
        </>
      )}

      {adjust && <AdjustModal target={adjust} onClose={() => setAdjust(null)} onDone={load} />}
    </div>
  )
}
