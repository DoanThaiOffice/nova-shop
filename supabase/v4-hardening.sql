-- =====================================================================
--  NOVA v4: SIẾT BẢO MẬT + TĂNG TỐC (theo Security / Performance Advisor)
--  Chạy SAU v3-inventory.sql. Không đổi dữ liệu. Chạy lại nhiều lần vẫn an toàn.
-- =====================================================================

-- 1. Hàm trigger (hệ thống tự chạy): không cho ai gọi trực tiếp qua API.
--    Trigger vẫn hoạt động bình thường vì Postgres không kiểm tra quyền EXECUTE khi trigger chạy.
do $$
declare f text;
begin
  foreach f in array array[
    'public.handle_new_user()', 'public.guard_profile_update()', 'public.guard_variant_stock()',
    'public.log_stock_change()', 'public.order_items_stock()', 'public.orders_before_delete()',
    'public.orders_coupon_usage()', 'public.orders_status_stock()', 'public.orders_before_write()'
  ] loop
    if to_regprocedure(f) is not null then
      execute format('revoke execute on function %s from public, anon, authenticated', f);
    end if;
  end loop;
end $$;

-- 2. Hàm chỉ dành cho người đã đăng nhập: khách vãng lai không gọi được.
do $$
declare f text;
begin
  foreach f in array array[
    'public.adjust_stock(bigint, text, integer, text, text)',
    'public.cancel_my_order(bigint)',
    'public.check_coupon(text, integer)',
    'public.place_order(jsonb, text, text, text, text, text, text, text, text)',
    'public.submit_review(bigint, integer, text)'
  ] loop
    if to_regprocedure(f) is not null then
      execute format('revoke execute on function %s from public, anon', f);
      execute format('grant execute on function %s to authenticated', f);
    end if;
  end loop;
end $$;
-- Ghi chú: is_admin(), is_staff(), has_perm() vẫn phải cho mọi người gọi vì các quy tắc
-- RLS dùng chúng (kể cả khi khách xem sản phẩm). Chúng chỉ trả về đúng/sai về chính người gọi.

-- 3. Cố định search_path cho hàm còn thiếu
alter function public.orders_before_write() set search_path = public;

-- 4. Kho ảnh: ảnh vẫn xem được qua link công khai, nhưng chỉ nhân viên mới liệt kê được danh sách file
drop policy if exists "img_read" on storage.objects;
create policy "img_read" on storage.objects for select
  using (bucket_id = 'images' and (select public.is_staff()));

-- 5. Quy tắc RLS: gọi auth.uid() / has_perm() một lần cho cả truy vấn thay vì từng dòng
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select
  using (id = (select auth.uid()) or (select public.has_perm('customers.view')) or (select public.is_admin()));
drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update" on public.profiles for update
  using (id = (select auth.uid()) or (select public.is_admin()));

drop policy if exists "ord_read" on public.orders;
create policy "ord_read" on public.orders for select
  using (user_id = (select auth.uid()) or (select public.has_perm('orders.view')));
drop policy if exists "ord_insert" on public.orders;
create policy "ord_insert" on public.orders for insert with check ((select public.has_perm('orders.edit')));
drop policy if exists "ord_update" on public.orders;
create policy "ord_update" on public.orders for update using ((select public.has_perm('orders.edit')));
drop policy if exists "ord_delete" on public.orders;
create policy "ord_delete" on public.orders for delete using ((select public.has_perm('orders.delete')));

-- order_items: gộp đọc vào một quy tắc, quy tắc ghi tách theo thao tác (tránh 2 quy tắc SELECT chồng nhau)
drop policy if exists "item_read" on public.order_items;
drop policy if exists "item_write" on public.order_items;
drop policy if exists "item_insert" on public.order_items;
drop policy if exists "item_update" on public.order_items;
drop policy if exists "item_delete" on public.order_items;
create policy "item_read" on public.order_items for select
  using ((select public.has_perm('orders.view')) or exists (
    select 1 from public.orders o where o.id = order_items.order_id and o.user_id = (select auth.uid())));
create policy "item_insert" on public.order_items for insert with check ((select public.has_perm('orders.edit')));
create policy "item_update" on public.order_items for update using ((select public.has_perm('orders.edit')));
create policy "item_delete" on public.order_items for delete using ((select public.has_perm('orders.edit')));

drop policy if exists "wish_own" on public.wishlists;
create policy "wish_own" on public.wishlists for all
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "review_read" on public.reviews;
create policy "review_read" on public.reviews for select
  using (is_visible or user_id = (select auth.uid()) or (select public.has_perm('reviews.manage')));
drop policy if exists "review_delete" on public.reviews;
create policy "review_delete" on public.reviews for delete
  using (user_id = (select auth.uid()) or (select public.has_perm('reviews.manage')));
drop policy if exists "review_manage" on public.reviews;
create policy "review_manage" on public.reviews for update using ((select public.has_perm('reviews.manage')));

-- categories / posts / products: tách quy tắc ghi theo thao tác để không trùng quy tắc đọc
drop policy if exists "cat_write" on public.categories;
drop policy if exists "cat_insert" on public.categories;
drop policy if exists "cat_update" on public.categories;
drop policy if exists "cat_delete" on public.categories;
create policy "cat_insert" on public.categories for insert with check ((select public.has_perm('products.manage')));
create policy "cat_update" on public.categories for update using ((select public.has_perm('products.manage')));
create policy "cat_delete" on public.categories for delete using ((select public.has_perm('products.manage')));

drop policy if exists "post_read" on public.posts;
drop policy if exists "post_write" on public.posts;
drop policy if exists "post_insert" on public.posts;
drop policy if exists "post_update" on public.posts;
drop policy if exists "post_delete" on public.posts;
create policy "post_read" on public.posts for select using (is_published or (select public.has_perm('posts.manage')));
create policy "post_insert" on public.posts for insert with check ((select public.has_perm('posts.manage')));
create policy "post_update" on public.posts for update using ((select public.has_perm('posts.manage')));
create policy "post_delete" on public.posts for delete using ((select public.has_perm('posts.manage')));

drop policy if exists "prod_read" on public.products;
drop policy if exists "prod_write" on public.products;
drop policy if exists "prod_insert" on public.products;
drop policy if exists "prod_update" on public.products;
drop policy if exists "prod_delete" on public.products;
create policy "prod_read" on public.products for select using (is_active or (select public.is_staff()));
create policy "prod_insert" on public.products for insert with check ((select public.has_perm('products.manage')));
create policy "prod_update" on public.products for update using ((select public.has_perm('products.manage')));
create policy "prod_delete" on public.products for delete using ((select public.has_perm('products.manage')));

-- 6. Chỉ mục cho các khóa ngoại hay dùng
create index if not exists products_category_idx   on public.products(category_id);
create index if not exists variants_product_idx    on public.product_variants(product_id);
create index if not exists items_product_idx       on public.order_items(product_id);
create index if not exists items_variant_idx       on public.order_items(variant_id);
create index if not exists orders_updated_by_idx   on public.orders(updated_by);
create index if not exists posts_author_idx        on public.posts(author_id);
create index if not exists wishlists_product_idx   on public.wishlists(product_id);
create index if not exists reviews_user_idx        on public.reviews(user_id);
create index if not exists stock_mv_product_idx    on public.stock_movements(product_id);
create index if not exists stock_mv_order_idx      on public.stock_movements(order_id);
create index if not exists stock_mv_by_idx         on public.stock_movements(created_by);
