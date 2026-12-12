import { useEffect, useState } from 'react'
import { supabase, errMsg, uploadImage } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useToast } from '../lib/toast'
import { slugify, dateOnly } from '../lib/format'
import { Spinner, Modal, Field, Empty, ProductImage } from '../components/UI'
import { Ic, IconBtn, PageHead } from './ui'

const EMPTY = { title: '', slug: '', excerpt: '', content: '', cover_url: '', is_published: true }

export default function Posts() {
  const { user } = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState(null)
  const [edit, setEdit] = useState(null)

  const load = () => supabase.from('posts').select('*').order('created_at', { ascending: false }).order('id', { ascending: false }).then(({ data }) => setRows(data || []))
  useEffect(() => { load() }, [])

  const save = async (e) => {
    e.preventDefault()
    const { id, created_at, author_id, ...rest } = edit
    const payload = { ...rest, slug: rest.slug || slugify(rest.title), cover_url: rest.cover_url || null }
    const { error } = id
      ? await supabase.from('posts').update(payload).eq('id', id)
      : await supabase.from('posts').insert({ ...payload, author_id: user.id })
    if (error) return toast(errMsg(error), 'error')
    toast('Đã lưu bài viết')
    setEdit(null)
    load()
  }

  const remove = async (p) => {
    if (!confirm(`Xóa bài "${p.title}"?`)) return
    const { error } = await supabase.from('posts').delete().eq('id', p.id)
    if (error) return toast(errMsg(error), 'error')
    load()
  }

  const togglePublish = async (p) => {
    setRows((rs) => rs.map((x) => (x.id === p.id ? { ...x, is_published: !p.is_published } : x)))
    const { error } = await supabase.from('posts').update({ is_published: !p.is_published }).eq('id', p.id)
    if (error) { toast(errMsg(error), 'error'); load() }
  }

  const onFile = async (e) => {
    const f = e.target.files[0]
    if (!f) return
    try {
      const url = await uploadImage(f, 'posts')
      setEdit((x) => ({ ...x, cover_url: url }))
    } catch (err) {
      toast(errMsg(err), 'error')
    }
  }

  return (
    <div>
      <PageHead title="Bảng tin" sub={rows ? `${rows.length} bài viết, ${rows.filter((p) => p.is_published).length} đang hiển thị` : null}>
        <button className="btn btn-primary" onClick={() => setEdit(EMPTY)}>{Ic.plus} Viết bài mới</button>
      </PageHead>
      {rows === null ? <Spinner /> : rows.length === 0 ? <Empty title="Chưa có bài viết" /> : (
        <div className="card table-wrap">
          <table className="table table-rich">
            <thead><tr><th>Bài viết</th><th>Ngày đăng</th><th className="center">Hiển thị</th><th /></tr></thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td><div className="cell-product"><ProductImage src={p.cover_url} name={p.title} className="cell-thumb cell-thumb-wide" w={200} /><span><b>{p.title}</b><span className="tiny muted cell-clip">{p.excerpt}</span></span></div></td>
                  <td className="small muted nowrap">{dateOnly(p.created_at)}</td>
                  <td className="center"><input type="checkbox" className="switch" checked={p.is_published} onChange={() => togglePublish(p)} aria-label="Hiển thị bài viết" /></td>
                  <td>
                    <div className="row-actions">
                      <IconBtn icon={Ic.edit} label="Sửa bài viết" onClick={() => setEdit(p)} />
                      <IconBtn icon={Ic.trash} label="Xóa bài viết" danger onClick={() => remove(p)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && (
        <Modal wide title={edit.id ? 'Sửa bài viết' : 'Viết bài mới'} onClose={() => setEdit(null)}>
          <form className="stack" onSubmit={save}>
            <Field label="Tiêu đề"><input required value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value, ...(edit.id ? {} : { slug: slugify(e.target.value) }) })} /></Field>
            <Field label="Slug"><input value={edit.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} /></Field>
            <Field label="Tóm tắt"><input value={edit.excerpt || ''} onChange={(e) => setEdit({ ...edit, excerpt: e.target.value })} /></Field>
            <Field label="Nội dung" hint="Mỗi dòng là một đoạn văn"><textarea rows={10} value={edit.content || ''} onChange={(e) => setEdit({ ...edit, content: e.target.value })} /></Field>
            <Field label="Ảnh bìa">
              {edit.cover_url && <img src={edit.cover_url} alt="" className="preview-img" />}
              <input type="file" accept="image/*" onChange={onFile} />
            </Field>
            <label className="check"><input type="checkbox" checked={edit.is_published} onChange={(e) => setEdit({ ...edit, is_published: e.target.checked })} /> Hiển thị trên web</label>
            <button className="btn btn-primary">Lưu bài viết</button>
          </form>
        </Modal>
      )}
    </div>
  )
}
