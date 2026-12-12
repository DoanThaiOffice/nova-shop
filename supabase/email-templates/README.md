# Mẫu email tiếng Việt cho Supabase (đủ 13 loại)

Supabase → **Authentication → Emails**. Với từng mục: bấm vào mục → dán **Subject** → ở ô **Body** chọn hết nội dung cũ, dán toàn bộ file HTML tương ứng → **Save changes**.

Các mục trong nhóm **Security** (7–13) cần **bật công tắc** bên cạnh thì Supabase mới gửi.

| Mục trong Supabase | Subject | File |
|---|---|---|
| Confirm sign up | `Xác nhận email đăng ký tài khoản NOVA` | `01-confirm-signup.html` |
| Invite user | `Bạn được mời tham gia NOVA` | `02-invite-user.html` |
| Magic link or OTP | `Đăng nhập vào NOVA` | `03-magic-link.html` |
| Change email address | `Xác nhận đổi email tài khoản NOVA` | `04-change-email.html` |
| Reset password | `Đặt lại mật khẩu tài khoản NOVA` | `05-reset-password.html` |
| Reauthentication | `Mã xác minh NOVA: {{ .Token }}` | `06-reauthentication.html` |
| Password changed | `Mật khẩu tài khoản NOVA đã được thay đổi` | `07-password-changed.html` |
| Email address changed | `Email tài khoản NOVA đã được thay đổi` | `08-email-changed.html` |
| Phone number changed | `Số điện thoại tài khoản NOVA đã được thay đổi` | `09-phone-changed.html` |
| Sign-in method linked | `Đã thêm cách đăng nhập mới vào tài khoản NOVA` | `10-identity-linked.html` |
| Sign-in method removed | `Đã gỡ một cách đăng nhập khỏi tài khoản NOVA` | `11-identity-unlinked.html` |
| Verification method added | `Đã bật xác minh 2 bước cho tài khoản NOVA` | `12-mfa-added.html` |
| Verification method removed | `Đã gỡ phương thức xác minh khỏi tài khoản NOVA` | `13-mfa-removed.html` |
