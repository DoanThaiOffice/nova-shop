import { useEffect, useState } from 'react'
import { supabase, errMsg } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { dateOnly } from '../lib/format'
import { PERMISSIONS, DEFAULT_STAFF_PERMISSIONS } from '../config'
import { Spinner, Modal, Field } from '../components/UI'
import { Ic, IconBtn, PageHead } from './ui'
import { PasswordInput } from '../components/AuthInputs'

const ROLE_LABEL = { admin: 'Quản trị viên', staff: 'Nhân viên', customer: 'Khách hàng' }

// Gọi Edge Function admin-users (tạo tài khoản, đặt mật khẩu, xóa)
async function callAdmin(body) {
  const { data, error } = await supabase.functions.invoke('admin-users', { body })
  if (error) {
    let msg = error.message
    try { msg = (await error.context.json()).error || msg } catch {}
    if (msg.includes('Failed to send') || msg.includes('not found')) msg = 'Chưa cài Edge Function "admin-users" (xem README, bước 5)'
    throw new Error(msg)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

function PermEditor({ value, onChange }) {
  const toggle = (k) => onChange(value.includes(k) ? value.filter((x) => x !== k) : [...value, k])
  return (
    <div className="perm-list">
      {PERMISSIONS.map((p) => (
        <label key={p.key} className="check">
          <input type="checkbox" checked={value.includes(p.key)} onChange={() => toggle(p.key)} /> {p.label}
        </label>
      ))}
    </div>
  )
}

export default function Staff() {
  const { user } = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState(null)
  const [edit, setEdit] = useState(null)
  const [create, setCreate] = useState(null)
  const [pwFor, setPwFor] = useState(null)
  const [promote, setPromote] = useState('')

  const load = () =>
    supabase.from('profiles').select('*').in('role', ['staff', 'admin']).order('role').order('created_at').order('id')
      .then(({ data }) => setRows(data || []))
  useEffect(() => { load() }, [])

  const saveEdit = async (e) => {
    e.preventDefault()
    if (edit.id === user.id && edit.role !== 'admin') return toast('Không thể tự hạ quyền admin của chính mình', 'error')
    const { error } = await supabase.from('profiles').update({
      full_name: edit.full_name, phone: edit.phone, role: edit.role, permissions: edit.permissions, is_active: edit.is_active,
    }).eq('id', edit.id)
    if (error) return toast(errMsg(error), 'error')
    toast('Đã cập nhật phân quyền')
    setEdit(null)
    load()
  }

  const submitCreate = async (e) => {
    e.preventDefault()
    try {
      await callAdmin({ action: 'create_user', ...create })
      toast('Đã tạo tài khoản nhân viên')
      setCreate(null)
      load()
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const setPassword = async (e) => {
    e.preventDefault()
    try {
      await callAdmin({ action: 'set_password', user_id: pwFor.id, password: pwFor.password })
      toast(`Đã đặt mật khẩu mới cho ${pwFor.email}`)
      setPwFor(null)
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  const sendReset = async (p) => {
    const { error } = await supabase.auth.resetPasswordForEmail(p.email, { redirectTo: window.location.origin + window.location.pathname })
    if (error) return toast(errMsg(error), 'error')
    toast(`Đã gửi email đặt lại mật khẩu tới ${p.email}`)
  }

  const removeUser = async (p) => {
    if (!confirm(`Xóa vĩnh viễn tài khoản ${p.email}?`)) return
    try {
      await callAdmin({ action: 'delete_user', user_id: p.id })
      toast('Đã xóa tài khoản')
      load()
    } catch (err) {
      toast(err.message, 'error')
    }
  }

  // Nâng một khách hàng có sẵn thành nhân viên (không cần Edge Function)
  const doPromote = async (e) => {
    e.preventDefault()
    const { data, error } = await supabase.from('profiles').update({ role: 'staff', permissions: DEFAULT_STAFF_PERMISSIONS })
      .eq('email', promote.trim().toLowerCase()).select()
    if (error) return toast(errMsg(error), 'error')
    if (!data?.length) return toast('Không tìm thấy tài khoản với email này (người đó cần đăng ký trước)', 'error')
    toast('Đã chuyển thành nhân viên')
    setPromote('')
    load()
  }

  return (
    <div>
      <PageHead title="Nhân viên & phân quyền" sub="Quản trị viên có toàn quyền. Nhân viên chỉ thấy các mục được cấp quyền.">
        <button className="btn btn-primary" onClick={() => setCreate({ email: '', password: '', full_name: '', phone: '', role: 'staff', permissions: DEFAULT_STAFF_PERMISSIONS })}>
          {Ic.plus} Tạo tài khoản nhân viên
        </button>
      </PageHead>

      <form className="promote-bar" onSubmit={doPromote}>
        <span className="small"><b>Đã có tài khoản khách?</b> <span className="muted">Nhập email để chuyển thành nhân viên.</span></span>
        <input type="email" required placeholder="email@khachhang.com" aria-label="Email khách hàng" value={promote} onChange={(e) => setPromote(e.target.value)} />
        <button className="btn btn-ghost">Chuyển thành nhân viên</button>
      </form>

      {rows === null ? <Spinner /> : (
        <div className="card table-wrap">
          <table className="table table-rich">
            <thead><tr><th>Tài khoản</th><th>Vai trò</th><th>Quyền</th><th>Trạng thái</th><th /></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td><div className="cell-person"><span className={`avatar-sm ${p.role === 'admin' ? 'is-dark' : ''}`}>{(p.full_name || p.email || '?').trim().split(' ').pop()[0]}</span><span><b className="small">{p.full_name || 'Chưa đặt tên'} {p.id === user.id && <span className="badge badge-gray">Bạn</span>}</b><span className="tiny muted">{p.email}, từ {dateOnly(p.created_at)}</span></span></div></td>
                  <td><span className={`badge ${p.role === 'admin' ? 'badge-violet' : 'badge-blue'}`}>{ROLE_LABEL[p.role]}</span></td>
                  <td>
                    {p.role === 'admin' ? <span className="small">Toàn quyền</span> : (p.permissions || []).length ? (
                      <div className="perm-tags">{(p.permissions || []).map((k) => PERMISSIONS.find((x) => x.key === k)?.label.split(' (')[0]).filter(Boolean).map((l) => <span key={l}>{l}</span>)}</div>
                    ) : <span className="small muted">Chưa có quyền</span>}
                  </td>
                  <td>{p.is_active ? <span className="badge badge-green">Hoạt động</span> : <span className="badge badge-red">Đã khóa</span>}</td>
                  <td>
                    <div className="row-actions">
                      <IconBtn icon={Ic.shield} label="Phân quyền" onClick={() => setEdit({ ...p, permissions: p.permissions || [] })} />
                      <IconBtn icon={Ic.key} label="Đặt mật khẩu mới" onClick={() => setPwFor({ ...p, password: '' })} />
                      <IconBtn icon={Ic.mail} label="Gửi email đặt lại mật khẩu" onClick={() => sendReset(p)} />
                      {p.id !== user.id && <IconBtn icon={Ic.trash} label="Xóa tài khoản" danger onClick={() => removeUser(p)} />}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {edit && (
        <Modal title={`Phân quyền: ${edit.email}`} onClose={() => setEdit(null)}>
          <form className="stack" onSubmit={saveEdit}>
            <Field label="Họ tên"><input value={edit.full_name || ''} onChange={(e) => setEdit({ ...edit, full_name: e.target.value })} /></Field>
            <Field label="Số điện thoại"><input value={edit.phone || ''} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></Field>
            <Field label="Vai trò">
              <select value={edit.role} onChange={(e) => setEdit({ ...edit, role: e.target.value })}>
                <option value="staff">Nhân viên</option>
                <option value="admin">Quản trị viên (toàn quyền)</option>
                <option value="customer">Khách hàng (gỡ quyền quản trị)</option>
              </select>
            </Field>
            {edit.role === 'staff' && (
              <Field label="Quyền của nhân viên"><PermEditor value={edit.permissions} onChange={(v) => setEdit({ ...edit, permissions: v })} /></Field>
            )}
            <label className="check"><input type="checkbox" checked={edit.is_active} onChange={(e) => setEdit({ ...edit, is_active: e.target.checked })} /> Tài khoản đang hoạt động (bỏ chọn để khóa)</label>
            <button className="btn btn-primary">Lưu</button>
          </form>
        </Modal>
      )}

      {create && (
        <Modal title="Tạo tài khoản nhân viên" onClose={() => setCreate(null)}>
          <form className="stack" onSubmit={submitCreate}>
            <Field label="Họ tên"><input required value={create.full_name} onChange={(e) => setCreate({ ...create, full_name: e.target.value })} /></Field>
            <Field label="Email đăng nhập"><input type="email" required value={create.email} onChange={(e) => setCreate({ ...create, email: e.target.value })} /></Field>
            <PasswordInput label="Mật khẩu ban đầu" required minLength={6} value={create.password} onChange={(e) => setCreate({ ...create, password: e.target.value })} autoComplete="new-password" strength />
            <Field label="Số điện thoại"><input value={create.phone} onChange={(e) => setCreate({ ...create, phone: e.target.value })} /></Field>
            <Field label="Vai trò">
              <select value={create.role} onChange={(e) => setCreate({ ...create, role: e.target.value })}>
                <option value="staff">Nhân viên</option>
                <option value="admin">Quản trị viên</option>
              </select>
            </Field>
            {create.role === 'staff' && (
              <Field label="Quyền"><PermEditor value={create.permissions} onChange={(v) => setCreate({ ...create, permissions: v })} /></Field>
            )}
            <button className="btn btn-primary">Tạo tài khoản</button>
          </form>
        </Modal>
      )}

      {pwFor && (
        <Modal title={`Đặt mật khẩu mới: ${pwFor.email}`} onClose={() => setPwFor(null)}>
          <form className="stack" onSubmit={setPassword}>
            <p className="small muted">Dùng khi nhân viên quên mật khẩu. Sau khi đặt, báo mật khẩu mới cho nhân viên và nhắc họ tự đổi lại trong trang Tài khoản.</p>
            <PasswordInput label="Mật khẩu mới" required minLength={6} value={pwFor.password} onChange={(e) => setPwFor({ ...pwFor, password: e.target.value })} autoComplete="new-password" strength />
            <button className="btn btn-primary">Đặt mật khẩu</button>
          </form>
        </Modal>
      )}
    </div>
  )
}
