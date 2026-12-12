// Supabase Edge Function: admin-users
// Cho phép ADMIN tạo tài khoản nhân viên, đặt lại mật khẩu, xóa tài khoản.
// Mã này chạy trên server của Supabase (dùng service role key - KHÔNG bao giờ để key này trên web).
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const VALID_ROLES = ['customer', 'staff', 'admin']

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    const url = Deno.env.get('SUPABASE_URL')!
    // Project mới dùng khóa dạng sb_secret_... (SUPABASE_SECRET_KEYS là JSON {"default": "..."});
    // project cũ dùng SUPABASE_SERVICE_ROLE_KEY
    const pick = (name: string) => {
      try {
        const o = JSON.parse(Deno.env.get(name) ?? '{}')
        return o.default ?? Object.values(o)[0]
      } catch {
        return undefined
      }
    }
    const serviceKey = (pick('SUPABASE_SECRET_KEYS') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')) as string
    if (!serviceKey) return json({ error: 'Không tìm thấy secret key của project' }, 500)
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

    // 1. Xác định người gọi từ token đăng nhập
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: { user } } = await admin.auth.getUser(token)
    if (!user) return json({ error: 'Chưa đăng nhập' }, 401)

    const { data: me } = await admin.from('profiles').select('role, is_active').eq('id', user.id).single()
    if (!me || me.role !== 'admin' || !me.is_active) return json({ error: 'Chỉ admin mới được thực hiện' }, 403)

    const body = await req.json()
    const { action } = body

    // 2. Tạo tài khoản mới (nhân viên / admin)
    if (action === 'create_user') {
      const { email, password, full_name, phone, role = 'staff', permissions = [] } = body
      if (!email || !password || password.length < 6) return json({ error: 'Email và mật khẩu (>= 6 ký tự) là bắt buộc' }, 400)
      if (!VALID_ROLES.includes(role)) return json({ error: 'Vai trò không hợp lệ' }, 400)

      const { data, error } = await admin.auth.admin.createUser({
        email, password, email_confirm: true, user_metadata: { full_name, phone },
      })
      if (error) return json({ error: error.message }, 400)

      // Trigger đã tạo profile, cập nhật vai trò & quyền
      await admin.from('profiles').upsert({
        id: data.user.id, email, full_name: full_name ?? '', phone: phone ?? null, role, permissions,
      })
      return json({ ok: true, id: data.user.id })
    }

    // 3. Đặt lại mật khẩu cho nhân viên
    if (action === 'set_password') {
      const { user_id, password } = body
      if (!user_id || !password || password.length < 6) return json({ error: 'Mật khẩu phải >= 6 ký tự' }, 400)
      const { error } = await admin.auth.admin.updateUserById(user_id, { password })
      if (error) return json({ error: error.message }, 400)
      return json({ ok: true })
    }

    // 4. Xóa tài khoản
    if (action === 'delete_user') {
      const { user_id } = body
      if (user_id === user.id) return json({ error: 'Không thể tự xóa tài khoản của mình' }, 400)
      const { error } = await admin.auth.admin.deleteUser(user_id)
      if (error) return json({ error: error.message }, 400)
      return json({ ok: true })
    }

    return json({ error: 'Hành động không hợp lệ' }, 400)
  } catch (e) {
    return json({ error: String(e?.message ?? e) }, 500)
  }
})
