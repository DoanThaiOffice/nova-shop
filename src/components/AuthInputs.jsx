import { useEffect, useRef, useState } from 'react'

const Eye = ({ off }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M3 3l18 18" />}
  </svg>
)

// Đánh giá độ mạnh mật khẩu: 0..4
export function passwordScore(pw = '') {
  let s = 0
  if (pw.length >= 8) s++
  if (pw.length >= 12) s++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++
  if (/\d/.test(pw)) s++
  if (/[^A-Za-z0-9]/.test(pw)) s++
  return Math.min(4, pw.length < 6 ? 0 : s)
}
const LABELS = ['Quá ngắn', 'Yếu', 'Trung bình', 'Khá mạnh', 'Rất mạnh']

/** Ô mật khẩu có nút con mắt để hiện/ẩn, tùy chọn hiện độ mạnh */
export function PasswordInput({ label, value, onChange, autoComplete = 'current-password', strength = false, hint, error, ...rest }) {
  const [show, setShow] = useState(false)
  const score = passwordScore(value)
  return (
    <label className="field">
      {label && <span className="field-label">{label}</span>}
      <span className={`pw ${error ? 'has-error' : ''}`}>
        <input type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} {...rest} />
        <button type="button" className="pw-eye" onClick={() => setShow(!show)} aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} title={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>
          <Eye off={show} />
        </button>
      </span>
      {strength && value && (
        <span className="pw-meter" aria-live="polite">
          <span className="pw-bars">{[0, 1, 2, 3].map((i) => <span key={i} className={i < score ? `on s${score}` : ''} />)}</span>
          <span className={`pw-label s${score}`}>{LABELS[score]}</span>
        </span>
      )}
      {error ? <span className="field-error">{error}</span> : hint && <span className="field-hint">{hint}</span>}
    </label>
  )
}

/** Ô nhập mã OTP dạng từng ô, hỗ trợ dán cả mã */
export function OtpInput({ length = 8, onChange, onComplete, disabled, resetKey }) {
  const refs = useRef([])
  const [arr, setArr] = useState(() => Array(length).fill(''))

  useEffect(() => { setArr(Array(length).fill('')); refs.current[0]?.focus() }, [length, resetKey])

  const commit = (next, focusIdx) => {
    setArr(next)
    const code = next.join('')
    onChange?.(code)
    if (focusIdx !== undefined) refs.current[Math.max(0, Math.min(focusIdx, length - 1))]?.focus()
    if (next.every((c) => c !== '')) onComplete?.(code)
  }

  const fill = (text, start) => {
    const clean = text.replace(/\D/g, '').slice(0, length - start)
    if (!clean) return
    const next = arr.slice()
    clean.split('').forEach((c, k) => { next[start + k] = c })
    commit(next, start + clean.length)
  }

  const key = (i, e) => {
    if (e.key === 'Backspace') {
      e.preventDefault()
      const next = arr.slice()
      if (next[i]) { next[i] = ''; commit(next, i) } else if (i > 0) { next[i - 1] = ''; commit(next, i - 1) }
    } else if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus()
    else if (e.key === 'ArrowRight' && i < length - 1) refs.current[i + 1]?.focus()
  }

  return (
    <div className="otp" role="group" aria-label={`Mã xác minh ${length} số`} style={{ '--n': length }}>
      {arr.map((d, i) => (
        <input key={i} ref={(el) => (refs.current[i] = el)} inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'}
          value={d} disabled={disabled} aria-label={`Số thứ ${i + 1}`}
          onChange={(e) => { const v = e.target.value; fill(arr[i] && v.length === 2 ? v.slice(-1) : v, i) }} onKeyDown={(e) => key(i, e)}
          onPaste={(e) => { e.preventDefault(); fill(e.clipboardData.getData('text'), i) }}
          onFocus={(e) => e.target.select()} />
      ))}
    </div>
  )
}
