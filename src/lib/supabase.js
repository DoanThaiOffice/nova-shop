import { createClient } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config'

export const isConfigured = !SUPABASE_URL.includes('YOUR-PROJECT') && !SUPABASE_ANON_KEY.includes('YOUR-')

export const supabase = createClient(
  isConfigured ? SUPABASE_URL : 'https://placeholder.supabase.co',
  isConfigured ? SUPABASE_ANON_KEY : 'placeholder',
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
)

// Đưa lỗi Supabase/Postgres về câu tiếng Việt dễ hiểu
export function errMsg(error) {
  if (!error) return ''
  const m = error.message || String(error)
  if (m.includes('Invalid login credentials')) return 'Email hoặc mật khẩu không đúng'
  if (m.includes('Email not confirmed')) return 'Email chưa được xác nhận, vui lòng kiểm tra hộp thư'
  if (m.includes('User already registered')) return 'Email này đã được đăng ký'
  if (m.includes('Password should be')) return 'Mật khẩu phải có ít nhất 6 ký tự'
  if (m.includes('duplicate key') && m.includes('slug')) return 'Đường dẫn (slug) đã tồn tại, hãy đổi tên khác'
  if (m.includes('row-level security')) return 'Bạn không có quyền thực hiện thao tác này'
  if (m.includes('rate limit')) return 'Thao tác quá nhanh, vui lòng thử lại sau ít phút'
  if (m.includes('Failed to fetch')) return 'Không kết nối được máy chủ, kiểm tra mạng hoặc cấu hình Supabase'
  return m
}

// Tải ảnh lên Storage bucket "images", trả về URL công khai
export async function uploadImage(file, folder = 'products') {
  const ext = file.name.split('.').pop().toLowerCase()
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
  const { error } = await supabase.storage.from('images').upload(path, file, { cacheControl: '31536000' })
  if (error) throw error
  return supabase.storage.from('images').getPublicUrl(path).data.publicUrl
}
