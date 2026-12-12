// =====================================================================
//  CẤU HÌNH WEB - chỉ cần sửa file này
// =====================================================================

// Lấy ở Supabase Dashboard -> Project Settings -> API
// (anon key được phép để công khai, dữ liệu đã được bảo vệ bằng phân quyền trong database)
export const SUPABASE_URL = 'https://luudvqftzjlkpjecrhgq.supabase.co'
export const SUPABASE_ANON_KEY = 'sb_publishable_80y163ERjBI-VyIhMAkGAQ_KtXLkICS'

export const SHOP = {
  name: 'NOVA',
  slogan: 'Mặc đẹp mỗi ngày, không cần nghĩ nhiều',
  hotline: '1900 0000',
  email: 'hotro@nova.vn',
  address: '123 Đường ABC, Quận 1, TP. Hồ Chí Minh',
  freeShipFrom: 500000, // phải khớp với hàm place_order trong schema.sql
  shippingFee: 30000,
}

// Danh sách quyền có thể cấp cho nhân viên
export const PERMISSIONS = [
  { key: 'orders.view', label: 'Xem đơn hàng' },
  { key: 'orders.edit', label: 'Cập nhật đơn hàng (trạng thái, thông tin, sản phẩm)' },
  { key: 'orders.delete', label: 'Xóa đơn hàng' },
  { key: 'inventory.manage', label: 'Quản lý tồn kho' },
  { key: 'products.manage', label: 'Quản lý sản phẩm & danh mục' },
  { key: 'posts.manage', label: 'Quản lý bảng tin' },
  { key: 'customers.view', label: 'Xem danh sách khách hàng' },
]

export const DEFAULT_STAFF_PERMISSIONS = ['orders.view', 'orders.edit', 'inventory.manage']

export const ORDER_STATUS = {
  pending: { label: 'Chờ xác nhận', color: 'amber' },
  confirmed: { label: 'Đã xác nhận', color: 'blue' },
  shipping: { label: 'Đang giao', color: 'violet' },
  completed: { label: 'Hoàn thành', color: 'green' },
  cancelled: { label: 'Đã hủy', color: 'red' },
}

export const PAYMENT_METHODS = {
  cod: 'Thanh toán khi nhận hàng (COD)',
  bank: 'Chuyển khoản ngân hàng',
}
