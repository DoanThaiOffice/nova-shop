import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams, Navigate } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { Field } from '../components/UI'
import { SHOP } from '../config'

// Địa chỉ gốc của web (dùng cho link trong email)
const siteUrl = () => window.location.origin + window.location.pathname

function GoogleButton({ label = 'Tiếp tục với Google', next }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true)
    if (next) sessionStorage.setItem('nova_after_login', next)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: siteUrl(), queryParams: { prompt: 'select_account' } },
    })
    if (error) {
      setBusy(false)
      toast(error.message.includes('not enabled') ? 'Đăng nhập Google chưa được bật trong Supabase' : errMsg(error), 'error')
    }
  }
  return (
    <>
      <button type="button" className="btn btn-ghost btn-block btn-lg btn-google" onClick={go} disabled={busy}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        {busy ? 'Đang chuyển tới Google...' : label}
      </button>
      <div className="or"><span>hoặc</span></div>
    </>
  )
}

function AuthCard({ title, sub, children, admin }) {
  return (
    <div className={`auth-wrap ${admin ? 'auth-admin' : ''}`}>
      <div className="auth-card">
        {admin && <div className="logo center">{SHOP.name}<span className="logo-dot">.</span></div>}
        <h1>{title}</h1>
        {sub && <p className="muted">{sub}</p>}
        {children}
      </div>
    </div>
  )
}

export function Login({ admin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [params] = useSearchParams()
  const { user, isStaff, loading, profile } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const next = params.get('next') || (admin ? '/admin' : '/tai-khoan')

  useEffect(() => {
    if (loading || !user || !profile) return
    if (admin && !isStaff) {
      toast('Tài khoản này không có quyền vào trang quản trị', 'error')
      supabase.auth.signOut()
      return
    }
    nav(next, { replace: true })
  }, [user, profile, isStaff, loading]) // eslint-disable-line

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    toast('Đăng nhập thành công')
  }

  return (
    <AuthCard admin={admin} title={admin ? 'Đăng nhập quản trị' : 'Đăng nhập'} sub={admin ? 'Dành cho nhân viên và quản trị viên' : 'Chào mừng bạn quay lại!'}>
      <GoogleButton next={next} />
      <form onSubmit={submit} className="stack">
        <Field label="Email"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></Field>
        <Field label="Mật khẩu"><input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" /></Field>
        <div className="row-between small">
          <span />
          <Link to="/quen-mat-khau" className="link">Quên mật khẩu?</Link>
        </div>
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Đang đăng nhập...' : 'Đăng nhập'}</button>
      </form>
      {admin ? (
        <p className="center small"><Link to="/" className="link">← Về trang cửa hàng</Link></p>
      ) : (
        <p className="center small">Chưa có tài khoản? <Link to={`/dang-ky${params.get('next') ? `?next=${params.get('next')}` : ''}`} className="link">Đăng ký ngay</Link></p>
      )}
    </AuthCard>
  )
}

export function Register() {
  const [form, setForm] = useState({ full_name: '', phone: '', email: '', password: '', confirm: '' })
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [params] = useSearchParams()
  const { user } = useAuth()
  const toast = useToast()
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  if (user) return <Navigate to={params.get('next') || '/tai-khoan'} replace />

  const submit = async (e) => {
    e.preventDefault()
    if (form.password.length < 6) return toast('Mật khẩu phải có ít nhất 6 ký tự', 'error')
    if (form.password !== form.confirm) return toast('Mật khẩu nhập lại không khớp', 'error')
    setBusy(true)
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: { data: { full_name: form.full_name, phone: form.phone }, emailRedirectTo: siteUrl() },
    })
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    if (!data.session) setSent(true) // cần xác nhận email
    else toast('Tạo tài khoản thành công')
  }

  if (sent)
    return (
      <AuthCard title="Kiểm tra email của bạn" sub={`Chúng tôi đã gửi link xác nhận tới ${form.email}. Bấm vào link để kích hoạt tài khoản.`}>
        <Link to="/dang-nhap" className="btn btn-primary btn-block">Đến trang đăng nhập</Link>
      </AuthCard>
    )

  return (
    <AuthCard title="Tạo tài khoản" sub="Theo dõi đơn hàng và nhận ưu đãi thành viên">
      <GoogleButton label="Đăng ký bằng Google" next={params.get('next') || '/tai-khoan'} />
      <form onSubmit={submit} className="stack">
        <Field label="Họ và tên"><input required value={form.full_name} onChange={set('full_name')} /></Field>
        <Field label="Số điện thoại"><input value={form.phone} onChange={set('phone')} inputMode="tel" /></Field>
        <Field label="Email"><input type="email" required value={form.email} onChange={set('email')} autoComplete="email" /></Field>
        <Field label="Mật khẩu"><input type="password" required value={form.password} onChange={set('password')} autoComplete="new-password" /></Field>
        <Field label="Nhập lại mật khẩu"><input type="password" required value={form.confirm} onChange={set('confirm')} autoComplete="new-password" /></Field>
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Đang tạo...' : 'Đăng ký'}</button>
      </form>
      <p className="center small">Đã có tài khoản? <Link to="/dang-nhap" className="link">Đăng nhập</Link></p>
    </AuthCard>
  )
}

export function ForgotPassword() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: siteUrl() })
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    setSent(true)
  }

  return (
    <AuthCard title="Quên mật khẩu" sub={sent ? `Nếu ${email} có tài khoản, bạn sẽ nhận được email chứa link đặt lại mật khẩu.` : 'Nhập email để nhận link đặt lại mật khẩu'}>
      {!sent && (
        <form onSubmit={submit} className="stack">
          <Field label="Email"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'Đang gửi...' : 'Gửi link đặt lại'}</button>
        </form>
      )}
      <p className="center small"><Link to="/dang-nhap" className="link">← Quay lại đăng nhập</Link></p>
    </AuthCard>
  )
}

export function ResetPassword() {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const { user, loading } = useAuth()
  const toast = useToast()
  const nav = useNavigate()

  if (!loading && !user)
    return (
      <AuthCard title="Link đã hết hạn" sub="Link đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu link mới.">
        <Link to="/quen-mat-khau" className="btn btn-primary btn-block">Gửi lại link</Link>
      </AuthCard>
    )

  const submit = async (e) => {
    e.preventDefault()
    if (password.length < 6) return toast('Mật khẩu phải có ít nhất 6 ký tự', 'error')
    if (password !== confirm) return toast('Mật khẩu nhập lại không khớp', 'error')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    toast('Đổi mật khẩu thành công')
    nav('/tai-khoan')
  }

  return (
    <AuthCard title="Đặt mật khẩu mới">
      <form onSubmit={submit} className="stack">
        <Field label="Mật khẩu mới"><input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></Field>
        <Field label="Nhập lại mật khẩu"><input type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" /></Field>
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>Lưu mật khẩu</button>
      </form>
    </AuthCard>
  )
}
