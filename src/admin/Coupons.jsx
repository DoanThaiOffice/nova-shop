import { useEffect, useState } from 'react'
import { supabase, errMsg } from '../lib/supabase'
import { useToast } from '../lib/toast'
import { vnd, dateOnly } from '../lib/format'
import { Spinner, Modal, Field, Empty } from '../components/UI'
import { Ic, IconBtn, PageHead } from './ui'

const TYPES = { percent: 'Giảm theo %', fixed: 'Giảm số tiền', freeship: 'Miễn phí giao hàng' }
const EMPTY = { code: '', description: '', type: 'percent', value: 10, max_discount: '', min_order: 0, usage_limit: '', per_user_limit: 1, starts_at: '', ends_at: '', is_active: true }

const toInput = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '')
const describe = (c) =>
  c.type === 'percent' ? `Giảm ${c.value}%${c.max_discount ? `, tối đa ${vnd(c.max_discount)}` : ''}`
    : c.type === 'fixed' ? `Giảm ${vnd(c.value)}` : 'Miễn phí giao hàng'

function state(c) {
  const now = new Date()
  if (!c.is_active) return ['Tạm tắt', 'badge-gray']
  if (c.ends_at && new Date(c.ends_at) < now) return ['Hết hạn', 'badge-red']
  if (c.starts_at && new Date(c.starts_at) > now) return ['Chưa bắt đầu', 'badge-blue']
  if (c.usage_limit !== null && c.used_count >= c.usage_limit) return ['Hết lượt', 'badge-amber']
  return ['Đang chạy', 'badge-green']
}

export default function Coupons() {
  const toast = useToast()
  const [rows, setRows] = useState(null)
  const [edit, setEdit] = useState(null)

  const load = () => supabase.from('coupons').select('*').order('created_at', { ascending: false }).order('id', { ascending: false }).then(({ data }) => setRows(data || []))
  useEffect(() => { load() }, [])

  const save = async (e) => {
    e.preventDefault()
    const num = (v) => (v === '' || v === null ? null : Number(v))
    const payload = {
      code: edit.code.trim().toUpperCase().replace(/\s+/g, ''),
      description: edit.description,
      type: edit.type,
      value: edit.type === 'freeship' ? 0 : Number(edit.value) || 0,
      max_discount: edit.type === 'percent' ? num(edit.max_discount) : null,
      min_order: Number(edit.min_order) || 0,
      usage_limit: num(edit.usage_limit),
      per_user_limit: num(edit.per_user_limit),
      starts_at: edit.starts_at ? new Date(edit.starts_at + 'T00:00:00').toISOString() : null,
      ends_at: edit.ends_at ? new Date(edit.ends_at + 'T23:59:59').toISOString() : null,
      is_active: edit.is_active,
    }
    if (!payload.code) return toast('Nhập mã giảm giá', 'error')
    if (payload.type === 'percent' && (payload.value < 1 || payload.value > 100)) return toast('Phần trăm giảm phải từ 1 đến 100', 'error')
    const { error } = edit.id
      ? await supabase.from('coupons').update(payload).eq('id', edit.id)
      : await supabase.from('coupons').insert(payload)
    if (error) return toast(error.message.includes('duplicate') ? 'Mã này đã tồn tại' : errMsg(error), 'error')
    toast('Đã lưu mã giảm giá')
    setEdit(null)
    load()
  }

  // Đổi ngay tại chỗ, không tải lại danh sách (tránh dòng bị nhảy)
  const toggle = async (c) => {
    setRows((rs) => rs.map((x) => (x.id === c.id ? { ...x, is_active: !c.is_active } : x)))
    const { error } = await supabase.from('coupons').update({ is_active: !c.is_active }).eq('id', c.id)
    if (error) { toast(errMsg(error), 'error'); load(); return }
    toast(c.is_active ? `Đã tắt mã ${c.code}` : `Đã bật mã ${c.code}`)
  }

  const remove = async (c) => {
    if (!confirm(`Xóa mã ${c.code}? Các đơn đã dùng mã vẫn giữ nguyên số tiền giảm.`)) return
    const { error } = await supabase.from('coupons').delete().eq('id', c.id)
    if (error) return toast(errMsg(error), 'error')
    load()
  }

  const set = (k) => (e) => setEdit({ ...edit, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  return (
    <div>
      <PageHead title="Mã giảm giá" sub="Khách nhập mã ở bước thanh toán. Số tiền giảm được tính tự động.">
        <button className="btn btn-primary" onClick={() => setEdit(EMPTY)}>{Ic.plus} Tạo mã giảm giá</button>
      </PageHead>

      {rows === null ? <Spinner /> : rows.length === 0 ? (
        <Empty title="Chưa có mã giảm giá"><button className="btn btn-primary" onClick={() => setEdit(EMPTY)}>Tạo mã đầu tiên</button></Empty>
      ) : (
        <div className="card table-wrap">
          <table className="table table-rich">
            <thead><tr><th>Mã</th><th>Ưu đãi</th><th>Điều kiện</th><th className="num">Đã dùng</th><th>Thời gian</th><th>Trạng thái</th><th className="center">Bật</th><th /></tr></thead>
            <tbody>
              {rows.map((c) => {
                const [label, cls] = state(c)
                return (
                  <tr key={c.id}>
                    <td><code className="code-pill">{c.code}</code>{c.description && <div className="tiny muted">{c.description}</div>}</td>
                    <td>{describe(c)}</td>
                    <td className="small">{c.min_order ? `Đơn từ ${vnd(c.min_order)}` : 'Mọi đơn'}{c.per_user_limit ? <div className="tiny muted">{c.per_user_limit} lần / khách</div> : null}</td>
                    <td className="num">{c.used_count}{c.usage_limit !== null && <span className="muted"> / {c.usage_limit}</span>}</td>
                    <td className="small">{c.starts_at || c.ends_at ? <>{c.starts_at ? dateOnly(c.starts_at) : '...'} – {c.ends_at ? dateOnly(c.ends_at) : 'không hạn'}</> : <span className="muted">Không giới hạn</span>}</td>
                    <td><span className={`badge ${cls}`}>{label}</span></td>
                    <td className="center"><input type="checkbox" className="switch" checked={c.is_active} onChange={() => toggle(c)} aria-label="Bật/tắt mã" /></td>
                    <td>
                      <div className="row-actions">
                        <IconBtn icon={Ic.edit} label="Sửa mã" onClick={() => setEdit({ ...c, max_discount: c.max_discount ?? '', usage_limit: c.usage_limit ?? '', per_user_limit: c.per_user_limit ?? '', starts_at: toInput(c.starts_at), ends_at: toInput(c.ends_at) })} />
                        <IconBtn icon={Ic.trash} label="Xóa mã" danger onClick={() => remove(c)} />
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {edit && (
        <Modal title={edit.id ? `Sửa mã ${edit.code}` : 'Tạo mã giảm giá'} onClose={() => setEdit(null)}>
          <form className="stack" onSubmit={save}>
            <div className="form-grid">
              <Field label="Mã (khách nhập)"><input required value={edit.code} onChange={set('code')} placeholder="VD: TET2027" style={{ textTransform: 'uppercase' }} /></Field>
              <Field label="Loại ưu đãi">
                <select value={edit.type} onChange={set('type')}>
                  {Object.entries(TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </Field>
            </div>
            {edit.type !== 'freeship' && (
              <div className="form-grid">
                <Field label={edit.type === 'percent' ? 'Giảm (%)' : 'Giảm (đ)'}><input type="number" min={1} required value={edit.value} onChange={set('value')} /></Field>
                {edit.type === 'percent' && <Field label="Giảm tối đa (đ)" hint="Để trống nếu không giới hạn"><input type="number" min={0} value={edit.max_discount} onChange={set('max_discount')} /></Field>}
              </div>
            )}
            <Field label="Mô tả hiển thị cho khách"><input value={edit.description || ''} onChange={set('description')} placeholder="VD: Giảm 10% cho đơn đầu tiên" /></Field>
            <div className="form-grid">
              <Field label="Đơn tối thiểu (đ)"><input type="number" min={0} value={edit.min_order} onChange={set('min_order')} /></Field>
              <Field label="Số lần / mỗi khách" hint="Để trống: không giới hạn"><input type="number" min={0} value={edit.per_user_limit} onChange={set('per_user_limit')} /></Field>
            </div>
            <div className="form-grid">
              <Field label="Tổng lượt dùng" hint="Để trống: không giới hạn"><input type="number" min={0} value={edit.usage_limit} onChange={set('usage_limit')} /></Field>
              <div />
            </div>
            <div className="form-grid">
              <Field label="Bắt đầu"><input type="date" value={edit.starts_at} onChange={set('starts_at')} /></Field>
              <Field label="Kết thúc"><input type="date" value={edit.ends_at} onChange={set('ends_at')} /></Field>
            </div>
            <label className="check"><input type="checkbox" checked={edit.is_active} onChange={set('is_active')} /> Cho phép sử dụng</label>
            <button className="btn btn-primary">{edit.id ? 'Lưu thay đổi' : 'Tạo mã'}</button>
          </form>
        </Modal>
      )}
    </div>
  )
}
