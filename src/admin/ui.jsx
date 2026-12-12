// Thành phần giao diện dùng chung cho trang quản trị
const p = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }

export const Ic = {
  edit: <svg {...p}><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></svg>,
  trash: <svg {...p}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>,
  plus: <svg {...p}><path d="M12 5v14M5 12h14" /></svg>,
  minus: <svg {...p}><path d="M5 12h14" /></svg>,
  search: <svg {...p}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
  eye: <svg {...p}><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>,
  box: <svg {...p}><path d="M21 8 12 3 3 8v8l9 5 9-5z" /><path d="m3 8 9 5 9-5M12 13v8" /></svg>,
  history: <svg {...p}><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></svg>,
  in: <svg {...p}><path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>,
  out: <svg {...p}><path d="M12 15V3M7 8l5-5 5 5M5 21h14" /></svg>,
  check: <svg {...p}><path d="m5 12 5 5 9-10" /></svg>,
  external: <svg {...p}><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>,
  arrowLeft: <svg {...p}><path d="M19 12H5M11 18l-6-6 6-6" /></svg>,
  shield: <svg {...p}><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" /><path d="m9 12 2 2 4-4" /></svg>,
  key: <svg {...p}><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M17 6l3 3M15 8l2 2" /></svg>,
  mail: <svg {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>,
  image: <svg {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="9" cy="9" r="2" /><path d="m21 15-5-5L5 21" /></svg>,
}

export function IconBtn({ icon, label, danger, ...rest }) {
  return (
    <button type="button" className={`ibtn ${danger ? 'ibtn-danger' : ''}`} aria-label={label} title={label} {...rest}>{icon}</button>
  )
}

export function SearchBox({ value, onChange, placeholder, onSubmit }) {
  return (
    <form className="searchbox" onSubmit={(e) => { e.preventDefault(); onSubmit?.() }} role="search">
      {Ic.search}
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </form>
  )
}

/** Nhãn tồn kho: xanh còn hàng, vàng sắp hết, đỏ hết hàng */
export function StockPill({ n, low = 10 }) {
  const cls = n <= 0 ? 'out' : n < low ? 'low' : 'ok'
  const text = n <= 0 ? 'Hết hàng' : n < low ? 'Sắp hết' : 'Còn hàng'
  return (
    <span className={`stock-pill ${cls}`}>
      <span className="stock-dot" />
      <b>{n}</b><span className="stock-text">{text}</span>
    </span>
  )
}

export function PageHead({ title, sub, children }) {
  return (
    <div className="admin-head">
      <div>
        <h1 className="admin-title">{title}</h1>
        {sub && <p className="muted small">{sub}</p>}
      </div>
      {children && <div className="admin-head-actions">{children}</div>}
    </div>
  )
}
