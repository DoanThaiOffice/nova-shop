-- =====================================================================
--  NOVA v2: MÃ GIẢM GIÁ, ĐỊA CHỈ TỈNH/PHƯỜNG, YÊU THÍCH, ĐÁNH GIÁ
--  Chạy SAU schema.sql + grants.sql. Chạy lại nhiều lần vẫn an toàn.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. ĐƠN HÀNG: thêm mã giảm giá + tỉnh/phường
-- ---------------------------------------------------------------------
alter table public.orders add column if not exists coupon_code text;
alter table public.orders add column if not exists discount int not null default 0 check (discount >= 0);
alter table public.orders add column if not exists province text;
alter table public.orders add column if not exists ward text;
alter table public.profiles add column if not exists province text;
alter table public.profiles add column if not exists ward text;

create or replace function public.orders_before_write()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' and new.code is null then
    new.code := 'DH' || to_char(now(), 'YYMMDD') || '-' ||
                upper(substr(md5(random()::text), 1, 4));
  end if;
  new.total := greatest(coalesce(new.subtotal, 0) + coalesce(new.shipping_fee, 0) - coalesce(new.discount, 0), 0);
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 2. MÃ GIẢM GIÁ
--    type: percent (giảm %), fixed (giảm số tiền), freeship (miễn phí ship)
-- ---------------------------------------------------------------------
create table if not exists public.coupons (
  id             bigint generated always as identity primary key,
  code           text not null unique,
  description    text default '',
  type           text not null default 'percent' check (type in ('percent','fixed','freeship')),
  value          int not null default 0 check (value >= 0),
  max_discount   int check (max_discount >= 0),
  min_order      int not null default 0 check (min_order >= 0),
  usage_limit    int check (usage_limit >= 0),
  per_user_limit int default 1 check (per_user_limit >= 0),
  used_count     int not null default 0,
  starts_at      timestamptz,
  ends_at        timestamptz,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now()
);

-- Tính số tiền giảm (dùng chung cho kiểm tra mã và đặt hàng)
create or replace function public.coupon_discount(p_code text, p_subtotal int, p_shipping int, p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  c coupons;
  v_used int;
  v_discount int;
begin
  select * into c from coupons where upper(code) = upper(trim(p_code));
  if not found or not c.is_active then
    raise exception 'Mã giảm giá không tồn tại';
  end if;
  if c.starts_at is not null and c.starts_at > now() then
    raise exception 'Mã giảm giá chưa đến thời gian sử dụng';
  end if;
  if c.ends_at is not null and c.ends_at < now() then
    raise exception 'Mã giảm giá đã hết hạn';
  end if;
  if c.usage_limit is not null and c.used_count >= c.usage_limit then
    raise exception 'Mã giảm giá đã hết lượt sử dụng';
  end if;
  if p_subtotal < c.min_order then
    raise exception 'Đơn hàng cần tối thiểu %đ để dùng mã này', replace(to_char(c.min_order, 'FM999G999G999'), ',', '.');
  end if;
  if p_user is not null and c.per_user_limit is not null and c.per_user_limit > 0 then
    select count(*) into v_used from orders
     where user_id = p_user and upper(coupon_code) = upper(c.code) and status <> 'cancelled';
    if v_used >= c.per_user_limit then
      raise exception 'Bạn đã dùng hết lượt cho mã này';
    end if;
  end if;

  v_discount := case c.type
    when 'percent'  then floor(p_subtotal * c.value / 100.0)::int
    when 'fixed'    then c.value
    when 'freeship' then p_shipping
  end;
  if c.max_discount is not null then v_discount := least(v_discount, c.max_discount); end if;
  v_discount := least(v_discount, p_subtotal + p_shipping);

  return jsonb_build_object('code', c.code, 'type', c.type, 'value', c.value,
                            'discount', v_discount, 'description', c.description);
end $$;

-- Khách kiểm tra mã trước khi đặt hàng
create or replace function public.check_coupon(p_code text, p_subtotal int)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_ship int := case when p_subtotal >= 500000 then 0 else 30000 end;
begin
  return public.coupon_discount(p_code, p_subtotal, v_ship, auth.uid());
end $$;

-- Hủy đơn có mã -> trả lại lượt dùng mã
create or replace function public.orders_coupon_usage()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.coupon_code is null then return new; end if;
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    update coupons set used_count = greatest(used_count - 1, 0) where upper(code) = upper(new.coupon_code);
  elsif old.status = 'cancelled' and new.status <> 'cancelled' then
    update coupons set used_count = used_count + 1 where upper(code) = upper(new.coupon_code);
  end if;
  return new;
end $$;
drop trigger if exists orders_coupon_trg on public.orders;
create trigger orders_coupon_trg after update of status on public.orders
  for each row execute function public.orders_coupon_usage();

-- ---------------------------------------------------------------------
-- 3. HÀM ĐẶT HÀNG MỚI (thêm mã giảm giá, tỉnh, phường)
-- ---------------------------------------------------------------------
drop function if exists public.place_order(jsonb,text,text,text,text,text);
create or replace function public.place_order(
  p_items jsonb, p_name text, p_phone text, p_address text,
  p_note text default '', p_payment text default 'cod',
  p_coupon text default null, p_province text default null, p_ward text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order   orders;
  v_item    jsonb;
  v_variant product_variants;
  v_product products;
  v_qty     int;
  v_sub     int;
  v_ship    int;
  v_coupon  jsonb;
  v_full    text;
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

  v_full := concat_ws(', ', nullif(trim(p_address), ''), nullif(trim(p_ward), ''), nullif(trim(p_province), ''));

  insert into orders (user_id, customer_name, phone, address, province, ward, note, payment_method)
  values (auth.uid(), trim(p_name), trim(p_phone), v_full, nullif(trim(p_province), ''), nullif(trim(p_ward), ''),
          coalesce(p_note, ''), coalesce(p_payment, 'cod'))
  returning * into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 99 then
      raise exception 'Số lượng không hợp lệ';
    end if;
    select * into v_variant from product_variants where id = (v_item->>'variant_id')::bigint for update;
    if not found then raise exception 'Sản phẩm không còn tồn tại'; end if;
    select * into v_product from products where id = v_variant.product_id and is_active;
    if not found then raise exception 'Sản phẩm đã ngừng bán'; end if;
    if v_variant.stock < v_qty then
      raise exception '"%" (% / %) chỉ còn % sản phẩm', v_product.name, v_variant.color, v_variant.size, v_variant.stock;
    end if;
    insert into order_items (order_id, product_id, variant_id, product_name, image_url, color, size, price, quantity)
    values (v_order.id, v_product.id, v_variant.id, v_product.name, v_product.images[1],
            v_variant.color, v_variant.size, v_product.price, v_qty);
  end loop;

  select subtotal into v_sub from orders where id = v_order.id;
  v_ship := case when v_sub >= 500000 then 0 else 30000 end;

  if coalesce(trim(p_coupon), '') <> '' then
    perform 1 from coupons where upper(code) = upper(trim(p_coupon)) for update;
    v_coupon := public.coupon_discount(p_coupon, v_sub, v_ship, auth.uid());
    update coupons set used_count = used_count + 1 where upper(code) = upper(v_coupon->>'code');
  end if;

  update orders set shipping_fee = v_ship,
                    coupon_code = v_coupon->>'code',
                    discount = coalesce((v_coupon->>'discount')::int, 0)
   where id = v_order.id
   returning * into v_order;

  -- nhớ địa chỉ cho lần sau
  update profiles set
    phone = coalesce(nullif(phone, ''), trim(p_phone)),
    address = coalesce(nullif(address, ''), trim(p_address)),
    province = coalesce(nullif(province, ''), nullif(trim(p_province), '')),
    ward = coalesce(nullif(ward, ''), nullif(trim(p_ward), ''))
  where id = auth.uid();

  return jsonb_build_object('id', v_order.id, 'code', v_order.code, 'total', v_order.total);
end $$;

-- ---------------------------------------------------------------------
-- 4. YÊU THÍCH
-- ---------------------------------------------------------------------
create table if not exists public.wishlists (
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  product_id bigint not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- ---------------------------------------------------------------------
-- 5. ĐÁNH GIÁ (chỉ khách đã nhận hàng mới được đánh giá)
-- ---------------------------------------------------------------------
create table if not exists public.reviews (
  id            bigint generated always as identity primary key,
  product_id    bigint not null references public.products(id) on delete cascade,
  user_id       uuid references public.profiles(id) on delete set null,
  reviewer_name text not null default 'Khách hàng',
  rating        int not null check (rating between 1 and 5),
  content       text default '',
  size_bought   text,
  is_visible    boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (product_id, user_id)
);
create index if not exists reviews_product_idx on public.reviews(product_id);

-- Gửi / sửa đánh giá
create or replace function public.submit_review(p_product_id bigint, p_rating int, p_content text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_size text;
  v_name text;
begin
  if auth.uid() is null then raise exception 'Bạn cần đăng nhập để đánh giá'; end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'Vui lòng chọn số sao từ 1 đến 5'; end if;
  if length(coalesce(p_content, '')) > 2000 then raise exception 'Nội dung đánh giá quá dài (tối đa 2000 ký tự)'; end if;

  select i.color || ' / ' || i.size into v_size
    from orders o join order_items i on i.order_id = o.id
   where o.user_id = auth.uid() and o.status = 'completed' and i.product_id = p_product_id
   order by o.created_at desc limit 1;
  if v_size is null then
    raise exception 'Bạn chỉ có thể đánh giá sản phẩm đã mua và nhận hàng thành công';
  end if;

  select coalesce(nullif(trim(full_name), ''), 'Khách hàng') into v_name from profiles where id = auth.uid();

  insert into reviews (product_id, user_id, reviewer_name, rating, content, size_bought)
  values (p_product_id, auth.uid(), v_name, p_rating, coalesce(trim(p_content), ''), v_size)
  on conflict (product_id, user_id) do update
    set rating = excluded.rating, content = excluded.content, updated_at = now();
end $$;

-- Điểm trung bình từng sản phẩm
create or replace view public.product_ratings with (security_invoker = true) as
  select product_id, round(avg(rating)::numeric, 1) as avg_rating, count(*)::int as review_count
    from public.reviews where is_visible group by product_id;

-- ---------------------------------------------------------------------
-- 6. BẢO MẬT
-- ---------------------------------------------------------------------
alter table public.coupons   enable row level security;
alter table public.wishlists enable row level security;
alter table public.reviews   enable row level security;

drop policy if exists "coupon_admin" on public.coupons;
create policy "coupon_admin" on public.coupons for all
  using (public.has_perm('coupons.manage')) with check (public.has_perm('coupons.manage'));

drop policy if exists "wish_own" on public.wishlists;
create policy "wish_own" on public.wishlists for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "review_read" on public.reviews;
create policy "review_read" on public.reviews for select
  using (is_visible or user_id = auth.uid() or public.has_perm('reviews.manage'));
drop policy if exists "review_manage" on public.reviews;
create policy "review_manage" on public.reviews for update
  using (public.has_perm('reviews.manage'));
drop policy if exists "review_delete" on public.reviews;
create policy "review_delete" on public.reviews for delete
  using (user_id = auth.uid() or public.has_perm('reviews.manage'));

grant select, insert, update, delete on public.coupons, public.wishlists to authenticated;
grant select, update, delete on public.reviews to authenticated;
grant select on public.reviews to anon;
grant select on public.product_ratings to anon, authenticated;
grant all on public.coupons, public.wishlists, public.reviews to service_role;

revoke execute on function public.coupon_discount(text,int,int,uuid) from public, anon, authenticated;
grant execute on function public.check_coupon(text,int) to anon, authenticated;
grant execute on function public.place_order(jsonb,text,text,text,text,text,text,text,text) to authenticated;
revoke execute on function public.place_order(jsonb,text,text,text,text,text,text,text,text) from anon;
grant execute on function public.submit_review(bigint,int,text) to authenticated;

-- Mã mẫu
insert into public.coupons (code, description, type, value, max_discount, min_order, usage_limit, per_user_limit)
values
  ('CHAOBAN', 'Giảm 10% cho đơn đầu tiên, tối đa 50.000đ', 'percent', 10, 50000, 0, null, 1),
  ('GIAM50K', 'Giảm 50.000đ cho đơn từ 399.000đ', 'fixed', 50000, null, 399000, 500, 2),
  ('FREESHIP', 'Miễn phí giao hàng mọi đơn', 'freeship', 0, null, 0, null, 3)
on conflict (code) do nothing;
