-- =====================================================================
--  NOVA SHOP - DATABASE SCHEMA (Supabase / PostgreSQL)
--  Cách dùng: Supabase Dashboard -> SQL Editor -> New query
--             -> dán toàn bộ file này -> Run
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. BẢNG NGƯỜI DÙNG (profiles) - gắn với tài khoản đăng nhập
--    role: customer (khách) | staff (nhân viên) | admin (quản trị)
--    permissions: quyền chi tiết của nhân viên (admin có tất cả)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text default '',
  phone       text,
  address     text,
  role        text not null default 'customer' check (role in ('customer','staff','admin')),
  permissions text[] not null default '{}',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Tự tạo profile khi có người đăng ký
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          new.raw_user_meta_data->>'phone')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Hàm kiểm tra quyền (dùng trong các chính sách bảo mật)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles
                 where id = auth.uid() and role = 'admin' and is_active);
$$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles
                 where id = auth.uid() and role in ('staff','admin') and is_active);
$$;

create or replace function public.has_perm(p text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles
                 where id = auth.uid() and is_active
                   and (role = 'admin' or (role = 'staff' and p = any(permissions))));
$$;

-- Chặn người thường tự nâng quyền cho mình
create or replace function public.guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if current_user in ('postgres', 'supabase_admin')
     or coalesce(auth.role(), '') = 'service_role'
     or public.is_admin() then
    return new;
  end if;
  if new.role is distinct from old.role
     or new.permissions is distinct from old.permissions
     or new.is_active is distinct from old.is_active
     or new.email is distinct from old.email then
    raise exception 'Bạn không có quyền thay đổi vai trò / phân quyền';
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.guard_profile_update();

-- ---------------------------------------------------------------------
-- 2. DANH MỤC & SẢN PHẨM
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id          bigint generated always as identity primary key,
  name        text not null,
  slug        text not null unique,
  image_url   text,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

create table if not exists public.products (
  id            bigint generated always as identity primary key,
  name          text not null,
  slug          text not null unique,
  category_id   bigint references public.categories(id) on delete set null,
  price         int not null check (price >= 0),          -- giá bán (VND)
  compare_price int check (compare_price >= 0),           -- giá gốc (gạch ngang)
  description   text default '',
  images        text[] not null default '{}',
  is_active     boolean not null default true,
  is_featured   boolean not null default false,
  created_at    timestamptz not null default now()
);

-- Biến thể: màu + size, mỗi biến thể có tồn kho riêng
create table if not exists public.product_variants (
  id          bigint generated always as identity primary key,
  product_id  bigint not null references public.products(id) on delete cascade,
  color       text not null default 'Mặc định',
  size        text not null default 'Free',
  stock       int not null default 0 check (stock >= 0),
  sku         text,
  unique (product_id, color, size)
);

-- ---------------------------------------------------------------------
-- 3. ĐƠN HÀNG
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id             bigint generated always as identity primary key,
  code           text unique,
  user_id        uuid references public.profiles(id) on delete set null,
  customer_name  text not null,
  phone          text not null,
  address        text not null,
  note           text default '',
  payment_method text not null default 'cod',
  status         text not null default 'pending'
                 check (status in ('pending','confirmed','shipping','completed','cancelled')),
  subtotal       int not null default 0,
  shipping_fee   int not null default 0,
  total          int not null default 0,
  staff_note     text default '',
  updated_by     uuid references public.profiles(id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.order_items (
  id            bigint generated always as identity primary key,
  order_id      bigint not null references public.orders(id) on delete cascade,
  product_id    bigint references public.products(id) on delete set null,
  variant_id    bigint references public.product_variants(id) on delete set null,
  product_name  text not null,
  image_url     text,
  color         text,
  size          text,
  price         int not null check (price >= 0),
  quantity      int not null check (quantity > 0)
);

create index if not exists orders_user_idx   on public.orders(user_id);
create index if not exists orders_status_idx on public.orders(status);
create index if not exists items_order_idx   on public.order_items(order_id);

-- Mã đơn + tổng tiền tự tính
create or replace function public.orders_before_write()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' and new.code is null then
    new.code := 'DH' || to_char(now(), 'YYMMDD') || '-' ||
                upper(substr(md5(random()::text), 1, 4));
  end if;
  new.total := coalesce(new.subtotal, 0) + coalesce(new.shipping_fee, 0);
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists orders_bw on public.orders;
create trigger orders_bw before insert or update on public.orders
  for each row execute function public.orders_before_write();

-- Tồn kho tự trừ / cộng khi thêm, sửa, xóa sản phẩm trong đơn
create or replace function public.order_items_stock()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_status text;
  v_order  bigint := coalesce(new.order_id, old.order_id);
begin
  select status into v_status from orders where id = v_order;
  -- Đơn không còn (đang xóa cả đơn) hoặc đã hủy -> không động vào kho
  if v_status is null or v_status = 'cancelled' then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' and new.variant_id is not null then
    update product_variants set stock = stock - new.quantity where id = new.variant_id;
  elsif tg_op = 'DELETE' and old.variant_id is not null then
    update product_variants set stock = stock + old.quantity where id = old.variant_id;
  elsif tg_op = 'UPDATE' then
    if old.variant_id is not null then
      update product_variants set stock = stock + old.quantity where id = old.variant_id;
    end if;
    if new.variant_id is not null then
      update product_variants set stock = stock - new.quantity where id = new.variant_id;
    end if;
  end if;

  update orders
     set subtotal = (select coalesce(sum(price * quantity), 0)
                       from order_items where order_id = v_order)
   where id = v_order;
  return coalesce(new, old);
exception when check_violation then
  raise exception 'Không đủ tồn kho cho sản phẩm này';
end $$;

drop trigger if exists order_items_stock_trg on public.order_items;
create trigger order_items_stock_trg
  after insert or update or delete on public.order_items
  for each row execute function public.order_items_stock();

-- Hủy đơn -> trả hàng về kho; mở lại đơn đã hủy -> trừ kho lại
create or replace function public.orders_status_stock()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    update product_variants v set stock = v.stock + i.quantity
      from order_items i where i.order_id = new.id and i.variant_id = v.id;
  elsif old.status = 'cancelled' and new.status <> 'cancelled' then
    update product_variants v set stock = v.stock - i.quantity
      from order_items i where i.order_id = new.id and i.variant_id = v.id;
  end if;
  return new;
exception when check_violation then
  raise exception 'Không đủ tồn kho để mở lại đơn này';
end $$;

drop trigger if exists orders_status_trg on public.orders;
create trigger orders_status_trg
  after update of status on public.orders
  for each row execute function public.orders_status_stock();

-- Xóa đơn chưa giao -> trả hàng về kho
create or replace function public.orders_before_delete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status in ('pending', 'confirmed') then
    update product_variants v set stock = v.stock + i.quantity
      from order_items i where i.order_id = old.id and i.variant_id = v.id;
  end if;
  return old;
end $$;

drop trigger if exists orders_bd on public.orders;
create trigger orders_bd before delete on public.orders
  for each row execute function public.orders_before_delete();

-- ---------------------------------------------------------------------
-- 4. HÀM ĐẶT HÀNG (giá tính ở server, khách không sửa giá được)
-- ---------------------------------------------------------------------
create or replace function public.place_order(
  p_items jsonb, p_name text, p_phone text, p_address text,
  p_note text default '', p_payment text default 'cod')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order   orders;
  v_item    jsonb;
  v_variant product_variants;
  v_product products;
  v_qty     int;
  v_sub     int;
begin
  if auth.uid() is null then
    raise exception 'Bạn cần đăng nhập để đặt hàng';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Giỏ hàng trống';
  end if;
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_phone), '') = ''
     or coalesce(trim(p_address), '') = '' then
    raise exception 'Vui lòng nhập đủ họ tên, số điện thoại, địa chỉ';
  end if;

  insert into orders (user_id, customer_name, phone, address, note, payment_method)
  values (auth.uid(), trim(p_name), trim(p_phone), trim(p_address),
          coalesce(p_note, ''), coalesce(p_payment, 'cod'))
  returning * into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 99 then
      raise exception 'Số lượng không hợp lệ';
    end if;

    select * into v_variant from product_variants
     where id = (v_item->>'variant_id')::bigint for update;
    if not found then raise exception 'Sản phẩm không còn tồn tại'; end if;

    select * into v_product from products
     where id = v_variant.product_id and is_active;
    if not found then raise exception 'Sản phẩm đã ngừng bán'; end if;

    if v_variant.stock < v_qty then
      raise exception '"%" (% / %) chỉ còn % sản phẩm',
        v_product.name, v_variant.color, v_variant.size, v_variant.stock;
    end if;

    insert into order_items (order_id, product_id, variant_id, product_name,
                             image_url, color, size, price, quantity)
    values (v_order.id, v_product.id, v_variant.id, v_product.name,
            v_product.images[1], v_variant.color, v_variant.size,
            v_product.price, v_qty);
  end loop;

  select subtotal into v_sub from orders where id = v_order.id;
  -- Phí ship: miễn phí từ 500.000đ, còn lại 30.000đ
  update orders set shipping_fee = case when v_sub >= 500000 then 0 else 30000 end
   where id = v_order.id
   returning * into v_order;

  return jsonb_build_object('id', v_order.id, 'code', v_order.code, 'total', v_order.total);
end $$;

-- Khách tự hủy đơn khi còn "Chờ xác nhận"
create or replace function public.cancel_my_order(p_order_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  update orders set status = 'cancelled'
   where id = p_order_id and user_id = auth.uid() and status = 'pending';
  if not found then
    raise exception 'Không thể hủy đơn này (đơn đã được xử lý)';
  end if;
end $$;

revoke execute on function public.place_order(jsonb,text,text,text,text,text) from anon;
revoke execute on function public.cancel_my_order(bigint) from anon;
grant execute on function public.place_order(jsonb,text,text,text,text,text) to authenticated;
grant execute on function public.cancel_my_order(bigint) to authenticated;

-- ---------------------------------------------------------------------
-- 5. BẢNG TIN
-- ---------------------------------------------------------------------
create table if not exists public.posts (
  id           bigint generated always as identity primary key,
  title        text not null,
  slug         text not null unique,
  excerpt      text default '',
  content      text default '',
  cover_url    text,
  is_published boolean not null default true,
  author_id    uuid references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 6. BẢO MẬT TỪNG DÒNG (Row Level Security)
-- ---------------------------------------------------------------------
alter table public.profiles         enable row level security;
alter table public.categories       enable row level security;
alter table public.products         enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.posts            enable row level security;

-- profiles
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles for select
  using (id = auth.uid() or public.has_perm('customers.view') or public.is_admin());
drop policy if exists "profiles_update" on public.profiles;
create policy "profiles_update" on public.profiles for update
  using (id = auth.uid() or public.is_admin());

-- categories
drop policy if exists "cat_read" on public.categories;
create policy "cat_read" on public.categories for select using (true);
drop policy if exists "cat_write" on public.categories;
create policy "cat_write" on public.categories for all
  using (public.has_perm('products.manage')) with check (public.has_perm('products.manage'));

-- products
drop policy if exists "prod_read" on public.products;
create policy "prod_read" on public.products for select
  using (is_active or public.is_staff());
drop policy if exists "prod_write" on public.products;
create policy "prod_write" on public.products for all
  using (public.has_perm('products.manage')) with check (public.has_perm('products.manage'));

-- variants (tồn kho)
drop policy if exists "var_read" on public.product_variants;
create policy "var_read" on public.product_variants for select using (true);
drop policy if exists "var_insert" on public.product_variants;
create policy "var_insert" on public.product_variants for insert
  with check (public.has_perm('products.manage') or public.has_perm('inventory.manage'));
drop policy if exists "var_update" on public.product_variants;
create policy "var_update" on public.product_variants for update
  using (public.has_perm('products.manage') or public.has_perm('inventory.manage'));
drop policy if exists "var_delete" on public.product_variants;
create policy "var_delete" on public.product_variants for delete
  using (public.has_perm('products.manage'));

-- orders (khách tạo đơn qua hàm place_order, không insert trực tiếp)
drop policy if exists "ord_read" on public.orders;
create policy "ord_read" on public.orders for select
  using (user_id = auth.uid() or public.has_perm('orders.view'));
drop policy if exists "ord_insert" on public.orders;
create policy "ord_insert" on public.orders for insert
  with check (public.has_perm('orders.edit'));
drop policy if exists "ord_update" on public.orders;
create policy "ord_update" on public.orders for update
  using (public.has_perm('orders.edit'));
drop policy if exists "ord_delete" on public.orders;
create policy "ord_delete" on public.orders for delete
  using (public.has_perm('orders.delete'));

-- order_items
drop policy if exists "item_read" on public.order_items;
create policy "item_read" on public.order_items for select
  using (exists (select 1 from orders o where o.id = order_id
                 and (o.user_id = auth.uid() or public.has_perm('orders.view'))));
drop policy if exists "item_write" on public.order_items;
create policy "item_write" on public.order_items for all
  using (public.has_perm('orders.edit')) with check (public.has_perm('orders.edit'));

-- posts
drop policy if exists "post_read" on public.posts;
create policy "post_read" on public.posts for select
  using (is_published or public.has_perm('posts.manage'));
drop policy if exists "post_write" on public.posts;
create policy "post_write" on public.posts for all
  using (public.has_perm('posts.manage')) with check (public.has_perm('posts.manage'));

-- ---------------------------------------------------------------------
-- 7. KHO ẢNH (Storage bucket "images", ai cũng xem được, nhân viên được tải lên)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('images', 'images', true)
on conflict (id) do nothing;

drop policy if exists "img_read" on storage.objects;
create policy "img_read" on storage.objects for select
  using (bucket_id = 'images');
drop policy if exists "img_write" on storage.objects;
create policy "img_write" on storage.objects for insert
  with check (bucket_id = 'images'
              and (public.has_perm('products.manage') or public.has_perm('posts.manage')));
drop policy if exists "img_delete" on storage.objects;
create policy "img_delete" on storage.objects for delete
  using (bucket_id = 'images'
         and (public.has_perm('products.manage') or public.has_perm('posts.manage')));
