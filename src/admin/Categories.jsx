import { useEffect, useState } from 'react'
import { supabase, errMsg, uploadImage } from '../lib/supabase'
import { useToast } from '../lib/toast'
import { slugify } from '../lib/format'
import { Spinner, Modal, Field } from '../components/UI'
import { Ic, IconBtn, PageHead } from './ui'

export default function Categories() {
  const toast = useToast()
  const [rows, setRows] = useState(null)
  const [edit, setEdit] = useState(null)

  const load = () => supabase.from('categories').select('*, products(count)').order('sort_order').then(({ data }) => setRows(data || []))
  useEffect(() => { load() }, [])

  const save = async (e) => {
    e.preventDefault()
    const payload = { name: edit.name, slug: edit.slug || slugify(edit.name), sort_order: Number(edit.sort_order) || 0, image_url: edit.image_url || null }
    const { error } = edit.id
      ? await supabase.from('categories').update(payload).eq('id', edit.id)
      : await supabase.from('categories').insert(payload)
    if (error) return toast(errMsg(error), 'error')
    toast('Đã lưu danh mục')
    setEdit(null)
    load()
  }

  const remove = async (c) => {
    if (!confirm(`Xóa danh mục "${c.name}"? Sản phẩm trong danh mục sẽ chuyển thành "không có danh mục".`)) return
    const { error } = await supabase.from('categories').delete().eq('id', c.id)
    if (error) return toast(errMsg(error), 'error')
    load()
  }

  const onFile = async (e) => {
    const f = e.target.files[0]
    if (!f) return
    try {
      const url = await uploadImage(f, 'categories')
      setEdit((x) => ({ ...x, image_url: url }))
    } catch (err) {
      toast(errMsg(err), 'error')
    }
  }

  return (
    <div>
      <PageHead title="Danh mục" sub="Thứ tự nhỏ hiển thị trước trên menu cửa hàng.">
        <button className="btn btn-primary" onClick={() => setEdit({ name: '', slug: '', sort_order: (rows?.length || 0) + 1 })}>{Ic.plus} Thêm danh mục</button>
      </PageHead>
      {rows === null ? <Spinner /> : (
        <div className="card table-wrap">
          <table className="table table-rich">
            <thead><tr><th className="center">Thứ tự</th><th>Tên danh mục</th><th>Đường dẫn</th><th className="num">Số sản phẩm</th><th /></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td className="center"><span className="order-num">{c.sort_order}</span></td>
                  <td><b>{c.name}</b></td>
                  <td className="small muted">{c.slug}</td>
                  <td className="num">{c.products?.[0]?.count ?? 0}</td>
                  <td>
                    <div className="row-actions">
                      <IconBtn icon={Ic.edit} label="Sửa danh mục" onClick={() => setEdit(c)} />
                      <IconBtn icon={Ic.trash} label="Xóa danh mục" danger onClick={() => remove(c)} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {edit && (
        <Modal title={edit.id ? 'Sửa danh mục' : 'Thêm danh mục'} onClose={() => setEdit(null)}>
          <form className="stack" onSubmit={save}>
            <Field label="Tên danh mục"><input required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value, ...(edit.id ? {} : { slug: slugify(e.target.value) }) })} /></Field>
            <Field label="Slug"><input value={edit.slug} onChange={(e) => setEdit({ ...edit, slug: e.target.value })} /></Field>
            <Field label="Thứ tự hiển thị"><input type="number" value={edit.sort_order} onChange={(e) => setEdit({ ...edit, sort_order: e.target.value })} /></Field>
            <Field label="Ảnh đại diện (tùy chọn)">
              {edit.image_url && <img src={edit.image_url} alt="" className="preview-img" />}
              <input type="file" accept="image/*" onChange={onFile} />
            </Field>
            <button className="btn btn-primary">Lưu</button>
          </form>
        </Modal>
      )}
    </div>
  )
}
