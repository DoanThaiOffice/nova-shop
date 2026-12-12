-- =====================================================================
--  CẤP QUYỀN TRUY CẬP BẢNG CHO WEB
--  Project Supabase mới không tự cấp quyền cho web (anon / authenticated),
--  nên phải chạy file này SAU schema.sql. Ai được làm gì vẫn do RLS kiểm soát.
-- =====================================================================
grant usage on schema public to anon, authenticated;

-- Khách chưa đăng nhập: chỉ được đọc danh mục, sản phẩm, tồn kho, bảng tin
grant select on public.categories, public.products, public.product_variants, public.posts to anon;

-- Người đã đăng nhập: quyền trên bảng, RLS sẽ giới hạn theo vai trò
grant select, insert, update, delete on
  public.profiles, public.categories, public.products, public.product_variants,
  public.orders, public.order_items, public.posts
to authenticated;

-- Hàm kiểm tra quyền (dùng bên trong RLS)
grant execute on function public.is_admin(), public.is_staff(), public.has_perm(text) to anon, authenticated;

-- Hàm đặt hàng / hủy đơn
grant execute on function public.place_order(jsonb,text,text,text,text,text) to authenticated;
grant execute on function public.cancel_my_order(bigint) to authenticated;

-- Cho server Supabase (Edge Function admin-users) toàn quyền
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;
