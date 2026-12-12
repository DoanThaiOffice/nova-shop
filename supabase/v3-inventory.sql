-- =====================================================================
--  NOVA v3: SỔ KHO (lịch sử nhập / xuất / điều chỉnh tồn kho)
--  Mọi thay đổi tồn kho đều được ghi lại: đặt hàng, hủy đơn, nhập hàng,
--  kiểm kê... Chạy SAU v2-features.sql. Chạy lại nhiều lần vẫn an toàn.
-- =====================================================================

create table if not exists public.stock_movements (
  id          bigint generated always as identity primary key,
  variant_id  bigint references public.product_variants(id) on delete cascade,
  product_id  bigint references public.products(id) on delete cascade,
  change      int not null,
  stock_after int not null,
  reason      text not null default 'Điều chỉnh',
  note        text default '',
  order_id    bigint references public.orders(id) on delete set null,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists stock_mv_variant_idx on public.stock_movements(variant_id, created_at desc);
create index if not exists stock_mv_created_idx on public.stock_movements(created_at desc);

-- Ghi sổ kho tự động mỗi khi tồn kho thay đổi
create or replace function public.log_stock_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_change int;
  v_reason text := nullif(current_setting('nova.stock_reason', true), '');
  v_note   text := coalesce(current_setting('nova.stock_note', true), '');
  v_order  bigint := nullif(current_setting('nova.stock_order', true), '')::bigint;
begin
  if tg_op = 'INSERT' then
    v_change := new.stock;
    if v_change = 0 then return new; end if;
    v_reason := coalesce(v_reason, 'Tồn kho ban đầu');
  else
    v_change := new.stock - old.stock;
    if v_change = 0 then return new; end if;
  end if;
  insert into stock_movements (variant_id, product_id, change, stock_after, reason, note, order_id, created_by)
  values (new.id, new.product_id, v_change, new.stock, coalesce(v_reason, 'Điều chỉnh'), v_note, v_order, auth.uid());
  return new;
end $$;

drop trigger if exists variants_stock_log on public.product_variants;
create trigger variants_stock_log after insert or update of stock on public.product_variants
  for each row execute function public.log_stock_change();

-- Gắn lý do "Đơn hàng ..." cho các thay đổi kho do đơn hàng gây ra
create or replace function public.order_items_stock()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_status text;
  v_code   text;
  v_order  bigint := coalesce(new.order_id, old.order_id);
begin
  select status, code into v_status, v_code from orders where id = v_order;
  if v_status is null or v_status = 'cancelled' then
    return coalesce(new, old);
  end if;
  perform set_config('nova.stock_reason', 'Đơn hàng ' || v_code, true);
  perform set_config('nova.stock_order', v_order::text, true);
  perform set_config('nova.stock_note', case tg_op when 'INSERT' then 'Bán hàng' when 'DELETE' then 'Bỏ sản phẩm khỏi đơn' else 'Sửa số lượng trong đơn' end, true);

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

  perform set_config('nova.stock_reason', '', true);
  perform set_config('nova.stock_order', '', true);
  perform set_config('nova.stock_note', '', true);

  update orders set subtotal = (select coalesce(sum(price * quantity), 0) from order_items where order_id = v_order)
   where id = v_order;
  return coalesce(new, old);
exception when check_violation then
  raise exception 'Không đủ tồn kho cho sản phẩm này';
end $$;

create or replace function public.orders_status_stock()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform set_config('nova.stock_order', new.id::text, true);
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    perform set_config('nova.stock_reason', 'Hủy đơn ' || new.code, true);
    perform set_config('nova.stock_note', 'Trả hàng về kho', true);
    update product_variants v set stock = v.stock + i.quantity
      from order_items i where i.order_id = new.id and i.variant_id = v.id;
  elsif old.status = 'cancelled' and new.status <> 'cancelled' then
    perform set_config('nova.stock_reason', 'Mở lại đơn ' || new.code, true);
    perform set_config('nova.stock_note', '', true);
    update product_variants v set stock = v.stock - i.quantity
      from order_items i where i.order_id = new.id and i.variant_id = v.id;
  end if;
  perform set_config('nova.stock_reason', '', true);
  perform set_config('nova.stock_order', '', true);
  perform set_config('nova.stock_note', '', true);
  return new;
exception when check_violation then
  raise exception 'Không đủ tồn kho để mở lại đơn này';
end $$;

create or replace function public.orders_before_delete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status in ('pending', 'confirmed') then
    perform set_config('nova.stock_reason', 'Xóa đơn ' || old.code, true);
    perform set_config('nova.stock_note', 'Trả hàng về kho', true);
    update product_variants v set stock = v.stock + i.quantity
      from order_items i where i.order_id = old.id and i.variant_id = v.id;
    perform set_config('nova.stock_reason', '', true);
    perform set_config('nova.stock_note', '', true);
  end if;
  return old;
end $$;

-- Nhập / xuất / kiểm kê kho từ trang Tồn kho
--   p_mode: 'add' (cộng thêm), 'remove' (trừ bớt), 'set' (đặt số lượng sau kiểm kê)
create or replace function public.adjust_stock(p_variant_id bigint, p_mode text, p_qty int, p_reason text, p_note text default '')
returns int language plpgsql security definer set search_path = public as $$
declare
  v_stock int;
  v_new   int;
begin
  if not (public.has_perm('inventory.manage')) then
    raise exception 'Bạn không có quyền quản lý tồn kho';
  end if;
  if p_qty is null or p_qty < 0 then raise exception 'Số lượng không hợp lệ'; end if;
  select stock into v_stock from product_variants where id = p_variant_id for update;
  if not found then raise exception 'Không tìm thấy phân loại sản phẩm'; end if;
  v_new := case p_mode when 'add' then v_stock + p_qty when 'remove' then v_stock - p_qty when 'set' then p_qty end;
  if v_new is null then raise exception 'Kiểu điều chỉnh không hợp lệ'; end if;
  if v_new < 0 then raise exception 'Tồn kho không đủ để xuất (hiện còn %)', v_stock; end if;
  perform set_config('nova.stock_reason', coalesce(nullif(trim(p_reason), ''), 'Điều chỉnh'), true);
  perform set_config('nova.stock_note', coalesce(p_note, ''), true);
  update product_variants set stock = v_new where id = p_variant_id;
  perform set_config('nova.stock_reason', '', true);
  perform set_config('nova.stock_note', '', true);
  return v_new;
end $$;

-- Chỉ người có quyền Tồn kho mới được sửa trực tiếp số lượng
create or replace function public.guard_variant_stock()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.stock is distinct from old.stock
     and current_user not in ('postgres', 'supabase_admin')
     and coalesce(auth.role(), '') <> 'service_role'
     and coalesce(current_setting('nova.stock_reason', true), '') = ''
     and not public.has_perm('inventory.manage') then
    raise exception 'Tồn kho chỉ được thay đổi ở trang Tồn kho';
  end if;
  return new;
end $$;
drop trigger if exists variants_stock_guard on public.product_variants;
create trigger variants_stock_guard before update of stock on public.product_variants
  for each row execute function public.guard_variant_stock();

alter table public.stock_movements enable row level security;
drop policy if exists "stock_mv_read" on public.stock_movements;
create policy "stock_mv_read" on public.stock_movements for select
  using (public.has_perm('inventory.manage') or public.has_perm('products.manage'));

grant select on public.stock_movements to authenticated;
grant all on public.stock_movements to service_role;
grant execute on function public.adjust_stock(bigint,text,int,text,text) to authenticated;
revoke execute on function public.adjust_stock(bigint,text,int,text,text) from anon;
