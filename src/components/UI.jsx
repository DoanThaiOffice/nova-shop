import { useEffect } from 'react'
import { ORDER_STATUS } from '../config'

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
          <button className="icon-btn" onClick={onClose} aria-label="Đóng">✕</button>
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

// Ảnh sản phẩm; chưa có ảnh thì hiện khối màu với chữ cái đầu
const tones = ['#d9e4d3', '#efe1cc', '#dfe3ea', '#ead8d3', '#e4dcef', '#d6e6e4']
export function ProductImage({ src, name = '', className = '' }) {
  if (src) return <img className={`pimg ${className}`} src={src} alt={name} loading="lazy" />
  const tone = tones[(name.length || 0) % tones.length]
  return (
    <div className={`pimg pimg-placeholder ${className}`} style={{ background: tone }}>
      <span>{name.trim().charAt(0) || 'N'}</span>
    </div>
  )
}

export function QtyInput({ value, onChange, max = 99 }) {
  return (
    <div className="qty">
      <button type="button" onClick={() => onChange(Math.max(1, value - 1))} aria-label="Giảm">−</button>
      <input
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
