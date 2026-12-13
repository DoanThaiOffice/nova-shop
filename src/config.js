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
  hotline: '090*********',
  email: 'support@nova.com.vn',
  address: '123 Đường ABC, Quận 1, TP. Hồ Chí Minh',
  otpLength: 8, // phải khớp Supabase → Authentication → Sign In / Providers → Email → OTP length
  freeShipFrom: 500000, // phải khớp với hàm place_order trong schema.sql
  shippingFee: 30000,
  // Nút chat với nhân viên trong trợ lý ảo. Để trống thì nút đó tự ẩn.
  zalo: '', // ví dụ: 'https://zalo.me/0901234567' (số Zalo của shop)
  messenger: '', // ví dụ: 'https://m.me/tenfanpage' (tên trang Facebook)
  hours: '8:00 – 22:00 mỗi ngày',
  returnDays: 60,
  deliveryDays: '2 – 4 ngày',
  announcements: ['Miễn phí giao hàng cho đơn từ 500.000đ', 'Đổi trả miễn phí trong 60 ngày', 'Thanh toán khi nhận hàng'],
}

// Banner trang chủ (ảnh ngang, nên >= 1800px chiều rộng)
export const BANNERS = [
  {
    image: 'https://images.unsplash.com/photo-1592728036073-d0ae31a18fdc',
    title: 'Áo thun mặc mỗi ngày',
    text: 'Cotton compact dày dặn, giữ form sau nhiều lần giặt.',
    cta: 'Mua áo thun',
    link: '/danh-muc/ao-thun',
  },
  {
    image: 'https://images.unsplash.com/photo-1587249247014-079373c40427',
    title: 'Chạy xa hơn, khô nhanh hơn',
    text: 'Bộ đồ chạy bộ vải nhẹ, có túi khóa kéo đựng chìa khóa.',
    cta: 'Xem đồ thể thao',
    link: '/danh-muc/the-thao',
  },
  {
    image: 'https://images.unsplash.com/photo-1489987707025-afc232f7ea0f',
    title: 'Sơ mi cho ngày nắng',
    text: 'Linen và Oxford thoáng mát, đi làm hay đi chơi đều hợp.',
    cta: 'Xem áo sơ mi',
    link: '/danh-muc/ao-so-mi',
  },
]

// Màu hiển thị cho chấm màu sản phẩm (tên màu trong tồn kho -> mã màu)
export const COLOR_HEX = {
  'Đen': '#000000', 'Trắng': '#ffffff', 'Xanh rêu': '#55603f', 'Xám': '#9a9a9a', 'Be': '#d9c8a9',
  'Xanh navy': '#1f2a44', 'Xanh dương': '#3a6ea5', 'Nâu': '#6b4a35', 'Đỏ': '#b3262b', 'Hồng': '#e7b6c0',
  'Vàng': '#e8c547', 'Xanh lá': '#3f7d4e', 'Mặc định': '#c9c9c9',
}

// Danh sách quyền có thể cấp cho nhân viên
export const PERMISSIONS = [
  { key: 'orders.view', label: 'Xem đơn hàng' },
  { key: 'orders.edit', label: 'Cập nhật đơn hàng (trạng thái, thông tin, sản phẩm)' },
  { key: 'orders.delete', label: 'Xóa đơn hàng' },
  { key: 'inventory.manage', label: 'Quản lý tồn kho' },
  { key: 'products.manage', label: 'Quản lý sản phẩm & danh mục' },
  { key: 'coupons.manage', label: 'Quản lý mã giảm giá' },
  { key: 'reviews.manage', label: 'Duyệt đánh giá sản phẩm' },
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
