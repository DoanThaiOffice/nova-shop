import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams, Navigate } from 'react-router-dom'
import { supabase, errMsg } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { Field } from '../components/UI'
import { PasswordInput, OtpInput, passwordScore } from '../components/AuthInputs'
import { SHOP, BANNERS } from '../config'
import { img } from '../lib/format'

// Địa chỉ gốc của web (dùng cho link trong email)
const siteUrl = () => window.location.origin + window.location.pathname
const isEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim())

function Spin() {
  return <span className="btn-spin" aria-hidden="true" />
}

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
      <button type="button" className="btn btn-outline btn-block btn-lg btn-google" onClick={go} disabled={busy}>
        {busy ? <Spin /> : (
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
          </svg>
        )}
        {busy ? 'Đang chuyển tới Google...' : label}
      </button>
      <div className="or"><span>hoặc dùng email</span></div>
    </>
  )
}

/** Bố cục chung: ảnh bên trái, form bên phải */
function AuthShell({ title, sub, children, admin, footer, step }) {
  const cover = BANNERS[0]?.image
  return (
    <div className={`auth ${admin ? 'auth-is-admin' : ''}`}>
      {!admin && cover && (
        <aside className="auth-art" aria-hidden="true">
          <img src={img(cover, 1200)} alt="" />
          <div className="auth-art-copy">
            <b>{SHOP.name}</b>
            <p>{SHOP.slogan}.</p>
          </div>
        </aside>
      )}
      <div className="auth-main">
        <div className="auth-box">
          {admin && <div className="brand auth-brand">{SHOP.name}<span className="auth-brand-tag">Quản trị</span></div>}
          {step && <div className="auth-steps" aria-label={`Bước ${step[0]} trên ${step[1]}`}>{Array.from({ length: step[1] }, (_, i) => <span key={i} className={i < step[0] ? 'on' : ''} />)}</div>}
          <h1>{title}</h1>
          {sub && <p className="auth-sub">{sub}</p>}
          {children}
          {footer && <div className="auth-foot">{footer}</div>}
        </div>
      </div>
    </div>
  )
}

export function Login({ admin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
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
    setErr('')
    if (!isEmail(email)) return setErr('Email chưa đúng định dạng')
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast('Đăng nhập thành công')
  }

  return (
    <AuthShell admin={admin} title={admin ? 'Đăng nhập quản trị' : 'Đăng nhập'}
      sub={admin ? 'Dành cho nhân viên và quản trị viên cửa hàng.' : 'Chào mừng bạn quay lại. Đăng nhập để đặt hàng và theo dõi đơn.'}
      footer={admin
        ? <Link to="/" className="link">Về trang cửa hàng</Link>
        : <>Chưa có tài khoản? <Link to={`/dang-ky${params.get('next') ? `?next=${params.get('next')}` : ''}`} className="link">Tạo tài khoản</Link></>}>
      <GoogleButton next={next} />
      <form onSubmit={submit} className="stack" noValidate>
        <Field label="Email"><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="Nhập email" /></Field>
        <div>
          <PasswordInput label="Mật khẩu" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Nhập mật khẩu"/>
          <div className="auth-row"><Link to="/quen-mat-khau" className="link small">Quên mật khẩu?</Link></div>
        </div>
        {err && <div className="alert alert-error" role="alert">{err}</div>}
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy && <Spin />}{busy ? 'Đang đăng nhập' : 'Đăng nhập'}</button>
      </form>
    </AuthShell>
  )
}

export function Register() {
  const [form, setForm] = useState({ full_name: '', phone: '', email: '', password: '', confirm: '' })
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [errors, setErrors] = useState({})
  const [params] = useSearchParams()
  const { user } = useAuth()
  const toast = useToast()
  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setErrors({ ...errors, [k]: '' }) }

  if (user) return <Navigate to={params.get('next') || '/tai-khoan'} replace />

  const submit = async (e) => {
    e.preventDefault()
    const er = {}
    if (!form.full_name.trim()) er.full_name = 'Nhập họ và tên'
    if (!isEmail(form.email)) er.email = 'Email chưa đúng định dạng'
    if (form.phone && !/^0\d{9}$/.test(form.phone.replace(/[\s.]/g, ''))) er.phone = 'Số điện thoại cần 10 số, bắt đầu bằng 0'
    if (form.password.length < 6) er.password = 'Mật khẩu cần ít nhất 6 ký tự'
    if (form.confirm !== form.password) er.confirm = 'Mật khẩu nhập lại chưa khớp'
    setErrors(er)
    if (Object.keys(er).length) return
    setBusy(true)
    const { data, error } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: { data: { full_name: form.full_name.trim(), phone: form.phone.replace(/[\s.]/g, '') }, emailRedirectTo: siteUrl() },
    })
    setBusy(false)
    if (error) return toast(errMsg(error), 'error')
    if (!data.session) setSent(true)
    else toast('Tạo tài khoản thành công')
  }

  if (sent)
    return (
      <AuthShell title="Kiểm tra hộp thư của bạn" sub={<>Chúng tôi đã gửi link xác nhận tới <b>{form.email}</b>. Bấm vào link trong email để kích hoạt tài khoản.</>}
        footer={<>Không thấy email? Hãy xem cả mục Spam hoặc Quảng cáo.</>}>
        <div className="auth-icon" aria-hidden="true">✉</div>
        <Link to="/dang-nhap" className="btn btn-primary btn-block btn-lg">Đến trang đăng nhập</Link>
      </AuthShell>
    )

  return (
    <AuthShell title="Tạo tài khoản" sub="Theo dõi đơn hàng, lưu sản phẩm yêu thích và nhận ưu đãi thành viên."
      footer={<>Đã có tài khoản? <Link to="/dang-nhap" className="link">Đăng nhập</Link></>}>
      <GoogleButton label="Đăng ký bằng Google" next={params.get('next') || '/tai-khoan'} />
      <form onSubmit={submit} className="stack" noValidate>
        <div className="form-grid">
          <Field label="Họ và tên"><input value={form.full_name} onChange={set('full_name')} autoComplete="name" className={errors.full_name ? 'is-invalid' : ''} />{errors.full_name && <span className="field-error">{errors.full_name}</span>}</Field>
          <Field label="Số điện thoại" hint="Không bắt buộc"><input value={form.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" className={errors.phone ? 'is-invalid' : ''} />{errors.phone && <span className="field-error">{errors.phone}</span>}</Field>
        </div>
        <Field label="Email"><input type="email" value={form.email} onChange={set('email')} autoComplete="email" placeholder="ban@email.com" className={errors.email ? 'is-invalid' : ''} />{errors.email && <span className="field-error">{errors.email}</span>}</Field>
        <PasswordInput label="Mật khẩu" value={form.password} onChange={set('password')} autoComplete="new-password" strength error={errors.password} hint="Ít nhất 6 ký tự, nên có chữ hoa, số và ký tự đặc biệt" />
        <PasswordInput label="Nhập lại mật khẩu" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" error={errors.confirm} />
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy && <Spin />}{busy ? 'Đang tạo tài khoản' : 'Tạo tài khoản'}</button>
        <p className="tiny muted center">Bằng việc tạo tài khoản, bạn đồng ý với chính sách mua hàng và bảo mật của {SHOP.name}.</p>
      </form>
    </AuthShell>
  )
}

/** Quên mật khẩu: 1) nhập email → 2) nhập mã trong email → 3) đặt mật khẩu mới */
export function ForgotPassword() {
  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [resetKey, setResetKey] = useState(0)
  const toast = useToast()
  const nav = useNavigate()
  const len = SHOP.otpLength || 6

  useEffect(() => {
    if (!cooldown) return
    const t = setTimeout(() => setCooldown(cooldown - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const send = async (e) => {
    e?.preventDefault()
    setErr('')
    if (!isEmail(email)) return setErr('Email chưa đúng định dạng')
    setBusy(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: siteUrl() })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    setStep(2)
    setCooldown(60)
    setCode('')
    setResetKey((k) => k + 1)
  }

  const verify = async (value = code) => {
    if (value.length !== len) return setErr(`Nhập đủ ${len} số trong email`)
    setErr('')
    setBusy(true)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: value, type: 'recovery' })
    setBusy(false)
    if (error) {
      setResetKey((k) => k + 1)
      setCode('')
      return setErr(/expired|invalid/i.test(error.message) ? 'Mã không đúng hoặc đã hết hạn. Kiểm tra lại email hoặc gửi mã mới.' : errMsg(error))
    }
    setStep(3)
  }

  const save = async (e) => {
    e.preventDefault()
    setErr('')
    if (pw.length < 6) return setErr('Mật khẩu cần ít nhất 6 ký tự')
    if (pw !== pw2) return setErr('Mật khẩu nhập lại chưa khớp')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast('Đã đặt mật khẩu mới')
    nav('/tai-khoan', { replace: true })
  }

  if (step === 1)
    return (
      <AuthShell step={[1, 3]} title="Quên mật khẩu" sub="Nhập email đã đăng ký. Chúng tôi sẽ gửi mã xác minh để bạn đặt mật khẩu mới."
        footer={<Link to="/dang-nhap" className="link">Quay lại đăng nhập</Link>}>
        <form onSubmit={send} className="stack" noValidate>
          <Field label="Email"><input type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="ban@email.com" /></Field>
          {err && <div className="alert alert-error" role="alert">{err}</div>}
          <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy && <Spin />}{busy ? 'Đang gửi mã' : 'Gửi mã xác minh'}</button>
        </form>
      </AuthShell>
    )

  if (step === 2)
    return (
      <AuthShell step={[2, 3]} title="Nhập mã xác minh" sub={<>Mã {len} số đã được gửi tới <b>{email}</b>. Mã có hiệu lực trong 1 giờ.</>}
        footer={<button type="button" className="link-btn" onClick={() => { setStep(1); setErr('') }}>Đổi email khác</button>}>
        <div className="stack">
          <OtpInput length={len} onChange={setCode} onComplete={verify} disabled={busy} resetKey={resetKey} />
          {err && <div className="alert alert-error" role="alert">{err}</div>}
          <button className="btn btn-primary btn-block btn-lg" onClick={() => verify()} disabled={busy || code.length !== len}>{busy && <Spin />}{busy ? 'Đang kiểm tra' : 'Xác minh'}</button>
          <p className="small muted center">
            Chưa nhận được mã?{' '}
            {cooldown > 0 ? <span>Gửi lại sau {cooldown}s</span> : <button type="button" className="link-btn link-strong" onClick={send}>Gửi lại mã</button>}
          </p>
          <p className="tiny muted center">Bạn cũng có thể bấm nút "Đặt mật khẩu mới" trong email để làm nhanh hơn.</p>
        </div>
      </AuthShell>
    )

  return (
    <AuthShell step={[3, 3]} title="Đặt mật khẩu mới" sub="Mật khẩu mới sẽ dùng cho các lần đăng nhập sau.">
      <form onSubmit={save} className="stack" noValidate>
        <PasswordInput label="Mật khẩu mới" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" strength />
        <PasswordInput label="Nhập lại mật khẩu mới" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
        {err && <div className="alert alert-error" role="alert">{err}</div>}
        <button className="btn btn-primary btn-block btn-lg" disabled={busy || passwordScore(pw) === 0}>{busy && <Spin />}{busy ? 'Đang lưu' : 'Lưu mật khẩu mới'}</button>
      </form>
    </AuthShell>
  )
}

/** Mở từ link trong email đặt lại mật khẩu */
export function ResetPassword() {
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const { user, loading } = useAuth()
  const toast = useToast()
  const nav = useNavigate()

  if (!loading && !user)
    return (
      <AuthShell title="Link đã hết hạn" sub="Link đặt lại mật khẩu không hợp lệ hoặc đã được dùng. Bạn có thể yêu cầu mã mới."
        footer={<Link to="/dang-nhap" className="link">Quay lại đăng nhập</Link>}>
        <Link to="/quen-mat-khau" className="btn btn-primary btn-block btn-lg">Gửi mã mới</Link>
      </AuthShell>
    )

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    if (pw.length < 6) return setErr('Mật khẩu cần ít nhất 6 ký tự')
    if (pw !== pw2) return setErr('Mật khẩu nhập lại chưa khớp')
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password: pw })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast('Đã đặt mật khẩu mới')
    nav('/tai-khoan')
  }

  return (
    <AuthShell title="Đặt mật khẩu mới" sub="Mật khẩu mới sẽ dùng cho các lần đăng nhập sau.">
      <form onSubmit={submit} className="stack" noValidate>
        <PasswordInput label="Mật khẩu mới" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" strength />
        <PasswordInput label="Nhập lại mật khẩu mới" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />
        {err && <div className="alert alert-error" role="alert">{err}</div>}
        <button className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy && <Spin />}{busy ? 'Đang lưu' : 'Lưu mật khẩu mới'}</button>
      </form>
    </AuthShell>
  )
}
