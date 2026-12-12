import { useEffect, useRef, useState } from 'react'

// Một màu cho một chuỗi số liệu (đã kiểm tra tương phản trên nền trắng)
const SERIES = '#257de0'

function useWidth() {
  const ref = useRef(null)
  const [w, setW] = useState(600)
  useEffect(() => {
    if (!ref.current) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return [ref, w]
}

const niceMax = (v) => {
  if (v <= 0) return 1
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  const n = v / p
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p
}

export const shortVnd = (n) => {
  if (n >= 1e9) return `${+(n / 1e9).toFixed(1)} tỷ`
  if (n >= 1e6) return `${+(n / 1e6).toFixed(1)} tr`
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`
  return String(n)
}

/** Biểu đồ vùng theo thời gian: data = [{ label, value, sub? }] */
export function AreaChart({ data, height = 260, format = (v) => v, valueLabel = 'Giá trị' }) {
  const [ref, w] = useWidth()
  const [hover, setHover] = useState(null)
  const pad = { t: 16, r: 12, b: 28, l: 52 }
  const iw = w - pad.l - pad.r
  const ih = height - pad.t - pad.b
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)))
  const x = (i) => pad.l + (data.length < 2 ? iw / 2 : (i / (data.length - 1)) * iw)
  const y = (v) => pad.t + ih - (v / max) * ih
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join('')
  const area = data.length ? `${line}L${x(data.length - 1)},${pad.t + ih}L${x(0)},${pad.t + ih}Z` : ''
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max)
  const every = Math.ceil(data.length / Math.max(2, Math.floor(iw / 70)))

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const px = e.clientX - r.left
    const i = Math.round(((px - pad.l) / iw) * (data.length - 1))
    setHover(Math.max(0, Math.min(data.length - 1, i)))
  }

  return (
    <div className="viz" ref={ref}>
      <svg width={w} height={height} role="img" aria-label={`${valueLabel} theo ngày`} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} className="viz-grid" />
            <text x={pad.l - 8} y={y(t)} className="viz-axis" textAnchor="end" dominantBaseline="middle">{format(t)}</text>
          </g>
        ))}
        {data.map((d, i) => ((i % every === 0 && data.length - 1 - i >= every * 0.6) || i === data.length - 1) && (
          <text key={i} x={x(i)} y={height - 8} className="viz-axis" textAnchor="middle">{d.label}</text>
        ))}
        <path d={area} fill={SERIES} opacity="0.1" />
        <path d={line} fill="none" stroke={SERIES} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {hover !== null && data[hover] && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} className="viz-cross" />
            <circle cx={x(hover)} cy={y(data[hover].value)} r="5" fill={SERIES} stroke="#fff" strokeWidth="2" />
          </g>
        )}
      </svg>
      {hover !== null && data[hover] && (
        <div className="viz-tip" style={{ left: Math.min(Math.max(x(hover), 90), w - 90), top: 4 }}>
          <div className="viz-tip-title">{data[hover].full || data[hover].label}</div>
          <div><span className="viz-key" style={{ background: SERIES }} />{valueLabel}: <b>{format(data[hover].value, true)}</b></div>
          {data[hover].sub && <div className="muted">{data[hover].sub}</div>}
        </div>
      )}
    </div>
  )
}

/** Biểu đồ thanh ngang xếp hạng: data = [{ label, value, sub? }] */
export function BarList({ data, format = (v) => v, empty = 'Chưa có dữ liệu' }) {
  const [hover, setHover] = useState(null)
  if (!data.length) return <p className="muted small">{empty}</p>
  const max = Math.max(...data.map((d) => d.value), 1)
  return (
    <ul className="barlist">
      {data.map((d, i) => (
        <li key={d.label} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} className={hover === i ? 'is-hover' : ''}>
          <div className="barlist-row">
            <span className="barlist-label" title={d.label}>{d.label}</span>
            <span className="barlist-value">{format(d.value)}</span>
          </div>
          <div className="barlist-track">
            <span style={{ width: `${(d.value / max) * 100}%`, background: SERIES }} />
          </div>
          {hover === i && d.sub && <div className="barlist-sub">{d.sub}</div>}
        </li>
      ))}
    </ul>
  )
}

/** Thanh phân bổ trạng thái: segments = [{ key, label, value, color }] */
export function StatusBar({ segments }) {
  const total = segments.reduce((s, x) => s + x.value, 0)
  if (!total) return <p className="muted small">Chưa có đơn hàng trong khoảng thời gian này</p>
  return (
    <div>
      <div className="stackbar" role="img" aria-label="Tỷ lệ đơn hàng theo trạng thái">
        {segments.filter((s) => s.value > 0).map((s) => (
          <span key={s.key} style={{ flexGrow: s.value, background: s.color }} title={`${s.label}: ${s.value}`} />
        ))}
      </div>
      <ul className="stackbar-legend">
        {segments.map((s) => (
          <li key={s.key}>
            <span className="viz-key" style={{ background: s.color }} />
            <span className="grow">{s.label}</span>
            <b>{s.value}</b>
            <span className="muted">{Math.round((s.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
