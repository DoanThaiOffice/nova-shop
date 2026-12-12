import { useEffect } from 'react'
import { ORDER_STATUS } from '../config'
import { img } from '../lib/format'

export function Spinner({ page }) {
  return (
    <div className={page ? 'spinner-page' : 'spinner-wrap'}>
      <div className="spinner" />
    </div>
  )
}

export function Empty({ title = 'Chưa có dữ liệu', children }) {
  return (
    <div className="empty">
      <div className="empty-icon">◌</div>
      <p className="empty-title">{title}</p>
      {children}
    </div>
  )
}

export function Modal({ title, onClose, children, wide }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Đóng" title="Đóng (Esc)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}

export function StatusBadge({ status }) {
  const s = ORDER_STATUS[status] || { label: status, color: 'gray' }
  return <span className={`badge badge-${s.color}`}>{s.label}</span>
}

// Ảnh sản phẩm; chưa có ảnh thì hiện khối xám với chữ cái đầu
export function ProductImage({ src, name = '', className = '', w = 800 }) {
  if (src) return <img className={`pimg ${className}`} src={img(src, w)} alt={name} loading="lazy" />
  return (
    <div className={`pimg pimg-placeholder ${className}`}>
      <span>{name.trim().charAt(0) || 'N'}</span>
    </div>
  )
}

export function QtyInput({ value, onChange, max = 99 }) {
  return (
    <div className="qty">
      <button type="button" onClick={() => onChange(Math.max(1, value - 1))} aria-label="Giảm">−</button>
      <input
        aria-label="Số lượng"
        type="number"
        value={value}
        min={1}
        max={max}
        onChange={(e) => onChange(Math.max(1, Math.min(max, Number(e.target.value) || 1)))}
      />
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} aria-label="Tăng">+</button>
    </div>
  )
}

export function Field({ label, children, hint }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  )
}
