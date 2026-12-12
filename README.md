# NOVA Shop – Web bán hàng (React + Supabase + GitHub Pages)

Web bán hàng có giỏ hàng, đăng nhập và đặt hàng, kèm trang quản trị phân quyền **nhân viên / admin**.

- **Giao diện:** React (Vite), chạy trên GitHub Pages (miễn phí)
- **Database, đăng nhập, lưu ảnh:** Supabase (PostgreSQL, miễn phí)

---

## Tính năng

**Khách hàng**
- Trang chủ, danh mục, lọc theo giá và size, sắp xếp, tìm kiếm
- Chi tiết sản phẩm: chọn màu và size, xem tồn kho, nhiều ảnh
- Giỏ hàng (lưu trên trình duyệt), thanh toán COD hoặc chuyển khoản, miễn phí ship từ 500K
- Đăng ký, đăng nhập, quên mật khẩu qua email
- Xem lịch sử và trạng thái đơn hàng, tự hủy đơn khi còn "Chờ xác nhận"
- Bảng tin (tin tức, khuyến mãi)

**Nhân viên** (`/#/admin`, quyền do admin cấp)
- Tổng quan: đơn hôm nay, đơn chờ xử lý, doanh thu, biểu đồ, hàng sắp hết
- Đơn hàng: lọc, tìm, đổi trạng thái, sửa thông tin, thêm/sửa/bỏ sản phẩm trong đơn, tạo đơn thủ công, xóa đơn
- Tồn kho: sửa nhanh số lượng, lọc hàng sắp hết hoặc đã hết
- Sản phẩm và danh mục: thêm/sửa/xóa, tải ảnh, tạo nhanh biến thể màu × size
- Bảng tin, danh sách khách hàng

**Admin**
- Toàn bộ quyền trên
- Tạo tài khoản nhân viên, phân quyền từng mục, khóa hoặc mở tài khoản
- Đặt mật khẩu mới khi nhân viên quên, hoặc gửi email đặt lại mật khẩu

**Tự động trong database:** đặt hàng thì trừ kho, hủy đơn thì cộng lại kho, sửa số lượng trong đơn thì kho và tổng tiền tự cập nhật. Giá luôn tính ở server nên khách không sửa giá được.

---

## Các quyền có thể cấp cho nhân viên

| Mã quyền | Ý nghĩa |
|---|---|
| `orders.view` | Xem đơn hàng |
| `orders.edit` | Cập nhật đơn hàng |
| `orders.delete` | Xóa đơn hàng |
| `inventory.manage` | Quản lý tồn kho |
| `products.manage` | Quản lý sản phẩm và danh mục |
| `posts.manage` | Quản lý bảng tin |
| `customers.view` | Xem khách hàng |

Nhân viên mới được cấp mặc định: xem đơn, cập nhật đơn, quản lý tồn kho.

---

## Hướng dẫn cài đặt

### Bước 1: Tạo project Supabase
1. Vào https://supabase.com, đăng nhập bằng GitHub, bấm **New project**.
2. Đặt tên, tạo mật khẩu database (lưu lại), chọn Region **Southeast Asia (Singapore)**.

### Bước 2: Tạo database
1. Trong Supabase: **SQL Editor** → **New query**.
2. Mở file `supabase/schema.sql`, copy toàn bộ, dán vào rồi bấm **Run**.
3. Tạo query mới, dán file `supabase/grants.sql` (cấp quyền cho web đọc/ghi bảng) rồi bấm **Run**.
4. Tạo query mới, dán file `supabase/seed.sql` (dữ liệu mẫu) rồi bấm **Run**.
5. Dán file `supabase/v2-features.sql` (mã giảm giá, yêu thích, đánh giá, địa chỉ tỉnh/phường) → **Run**.
6. (Tùy chọn) Dán file `supabase/demo-images.sql` để gắn ảnh mẫu cho sản phẩm, danh mục và bảng tin.

### Bước 3: Điền khóa kết nối
1. Supabase: **Project Settings** → **API** (hoặc **Data API**), copy **Project URL** và khóa **anon public**.
2. Mở `src/config.js`, dán vào `SUPABASE_URL` và `SUPABASE_ANON_KEY`.

> Khóa anon được phép để công khai, dữ liệu đã được bảo vệ bằng phân quyền trong database.
> **Không bao giờ** dán khóa `service_role` vào code web.

### Bước 4: Tạo tài khoản admin đầu tiên
1. Chạy web (bước 6 hoặc 7), vào trang **Đăng ký** và tạo tài khoản bằng email của bạn.
2. Vào Supabase **SQL Editor** và chạy:
   ```sql
   update profiles set role = 'admin' where email = 'email-cua-ban@gmail.com';
   ```
3. Đăng nhập lại. Trên menu sẽ có nút **Quản trị**, hoặc vào thẳng `/#/admin`.

### Bước 5: Cài chức năng admin tạo nhân viên và đặt mật khẩu
1. Supabase: **Edge Functions** → **Deploy a new function** → **Via Editor**.
2. Đặt tên function chính xác là `admin-users`.
3. Xóa code mẫu, dán toàn bộ `supabase/functions/admin-users/index.ts`, bấm **Deploy**.
4. Vào function vừa tạo → **Details** (Settings) → **tắt "Verify JWT with legacy secret"** → **Save**. Function tự kiểm tra người gọi có phải admin không, nên tắt mục này vẫn an toàn.

Nếu chưa cài bước này, admin vẫn nâng được khách hàng đã đăng ký thành nhân viên và gửi email đặt lại mật khẩu. Chỉ có tạo tài khoản mới, đặt mật khẩu trực tiếp và xóa tài khoản là cần bước này.

### Bước 6: Chạy thử trên máy
Cần cài [Node.js](https://nodejs.org) bản LTS.
```bash
npm install
npm run dev
```
Mở http://localhost:5173

### Bước 7: Đưa lên GitHub Pages
1. Trên GitHub repo: **Settings** → **Pages** → mục **Source** chọn **GitHub Actions**.
2. Push code lên nhánh `main`. Tab **Actions** sẽ tự build, khoảng 1–2 phút sau web chạy tại:
   `https://<ten-github>.github.io/<ten-repo>/`

### Bước 8: Cấu hình link trong email
Supabase: **Authentication** → **URL Configuration**:
- **Site URL:** `https://<ten-github>.github.io/<ten-repo>/`
- **Redirect URLs:** thêm `https://<ten-github>.github.io/<ten-repo>/**` và `http://localhost:5173/**`

Bước này giúp link xác nhận email và link đặt lại mật khẩu mở đúng trang web của bạn.

> Muốn khách đăng ký xong dùng ngay không cần xác nhận email: **Authentication** → **Sign In / Providers** → **Email** → tắt **Confirm email**.

---

### Bước 9 (tùy chọn): Đăng nhập bằng Google
1. Vào https://console.cloud.google.com → tạo project (hoặc chọn project có sẵn).
2. **APIs & Services → OAuth consent screen**: chọn **External**, điền tên app, email hỗ trợ → lưu.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID** → loại **Web application**.
   - **Authorized JavaScript origins:** `https://<ten-github>.github.io`
   - **Authorized redirect URIs:** `https://<project-id>.supabase.co/auth/v1/callback`
4. Copy **Client ID** và **Client secret**.
5. Supabase → **Authentication → Sign In / Providers → Google** → bật, dán Client ID + Client secret → **Save**.

Nhân viên đăng nhập Google bằng đúng email đã được cấp quyền sẽ vào được trang quản trị.

### Bước 10: Email tiếng Việt
Supabase → **Authentication → Emails** → tab **Templates**: với từng loại email, đổi **Subject** và dán nội dung file tương ứng trong `supabase/email-templates/` (xem bảng trong `supabase/email-templates/README.md`).

> Máy chủ email mặc định của Supabase chỉ gửi tới email thành viên của project và rất ít email mỗi giờ. Khi bán thật, cài **Custom SMTP** (Authentication → Emails → SMTP Settings) bằng dịch vụ như Resend hoặc Brevo để gửi được cho mọi khách và đổi tên người gửi thành "NOVA".

## Nguồn dữ liệu
- Danh sách 34 tỉnh/thành và phường/xã (`public/vn-units.json`) lấy từ [vietnamese-provinces-database](https://github.com/thanglequoc/vietnamese-provinces-database) (giấy phép MIT), theo Quyết định 19/2025/QĐ-TTg.
- Ảnh mẫu từ Unsplash (giấy phép Unsplash, dùng miễn phí).

## Tùy chỉnh
- Tên shop, hotline, địa chỉ, phí ship: `src/config.js`
- Banner trang chủ, thông báo chạy trên đầu trang: `BANNERS` và `SHOP.announcements` trong `src/config.js`
- Màu sắc và giao diện: các biến ở đầu file `src/styles.css`
- Nếu đổi mức miễn phí ship, sửa cả trong hàm `place_order` ở `supabase/schema.sql` rồi chạy lại.

## Cấu trúc thư mục
```
src/
  config.js          cấu hình chung
  pages/             trang cho khách
  admin/             trang quản trị
  components/        thành phần dùng chung
  lib/               kết nối Supabase, đăng nhập, giỏ hàng
supabase/
  schema.sql         bảng, phân quyền, hàm đặt hàng
  seed.sql           dữ liệu mẫu
  functions/admin-users/   Edge Function quản lý nhân viên
.github/workflows/deploy.yml   tự động deploy GitHub Pages
```
