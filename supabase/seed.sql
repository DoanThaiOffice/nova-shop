-- =====================================================================
--  DỮ LIỆU MẪU (chạy SAU schema.sql) - có thể xóa/sửa trong trang Admin
-- =====================================================================
insert into public.categories (name, slug, sort_order) values
  ('Áo thun',   'ao-thun',   1),
  ('Áo sơ mi',  'ao-so-mi',  2),
  ('Quần short','quan-short',3),
  ('Quần dài',  'quan-dai',  4),
  ('Đồ thể thao','the-thao', 5),
  ('Phụ kiện',  'phu-kien',  6)
on conflict (slug) do nothing;

insert into public.products (name, slug, category_id, price, compare_price, description, is_featured)
select v.name, v.slug, c.id, v.price, v.compare_price, v.description, v.featured
from (values
  ('Áo thun Cotton Compact Basic', 'ao-thun-cotton-compact-basic', 'ao-thun', 189000, 249000,
   'Chất cotton compact mềm mịn, ít xù lông, thấm hút mồ hôi tốt. Form regular dễ mặc hằng ngày.', true),
  ('Áo thun Oversize Graphic Wave', 'ao-thun-oversize-graphic-wave', 'ao-thun', 229000, null,
   'Form oversize rộng rãi, in hình bền màu sau nhiều lần giặt.', true),
  ('Áo sơ mi Linen Tay Ngắn', 'ao-so-mi-linen-tay-ngan', 'ao-so-mi', 359000, 429000,
   'Vải linen thoáng mát, phù hợp đi làm và đi chơi mùa hè.', true),
  ('Áo sơ mi Oxford Dài Tay', 'ao-so-mi-oxford-dai-tay', 'ao-so-mi', 399000, null,
   'Vải Oxford dày dặn, đứng form, chống nhăn nhẹ.', false),
  ('Quần short Kaki Everyday', 'quan-short-kaki-everyday', 'quan-short', 249000, 299000,
   'Kaki co giãn nhẹ, lưng thun phối dây rút tiện lợi.', true),
  ('Quần short Chạy bộ 2 lớp', 'quan-short-chay-bo-2-lop', 'the-thao', 279000, null,
   'Lớp lót bên trong, vải nhanh khô, có túi khóa kéo đựng chìa khóa.', true),
  ('Quần Jogger Nỉ Bông', 'quan-jogger-ni-bong', 'quan-dai', 329000, 389000,
   'Nỉ bông mềm ấm, bo gấu gọn gàng.', false),
  ('Quần Chinos Slim Fit', 'quan-chinos-slim-fit', 'quan-dai', 429000, null,
   'Dáng slim fit lịch sự, phối được với áo sơ mi hoặc áo thun.', true),
  ('Áo Polo Thể thao Thoáng khí', 'ao-polo-the-thao', 'the-thao', 299000, null,
   'Vải mắt chim thoáng khí, khử mùi.', false),
  ('Mũ lưỡi trai Canvas', 'mu-luoi-trai-canvas', 'phu-kien', 149000, 199000,
   'Vải canvas dày, khóa điều chỉnh phía sau.', false),
  ('Tất cổ ngắn (combo 3 đôi)', 'tat-co-ngan-combo-3', 'phu-kien', 99000, null,
   'Cotton kháng khuẩn, êm chân.', false),
  ('Túi Tote Vải Bố', 'tui-tote-vai-bo', 'phu-kien', 179000, null,
   'Túi tote rộng, có ngăn nhỏ bên trong.', false)
) as v(name, slug, cat, price, compare_price, description, featured)
join public.categories c on c.slug = v.cat
on conflict (slug) do nothing;

-- Biến thể: quần áo có 2 màu x 4 size, phụ kiện 1 màu x Free size
insert into public.product_variants (product_id, color, size, stock, sku)
select p.id, col.color, sz.size, 20 + (random() * 30)::int,
       upper(left(replace(p.slug, '-', ''), 6)) || '-' || left(col.color, 2) || '-' || sz.size
from public.products p
join public.categories c on c.id = p.category_id and c.slug <> 'phu-kien'
cross join (values ('Đen'), ('Trắng'), ('Xanh rêu')) as col(color)
cross join (values ('S'), ('M'), ('L'), ('XL')) as sz(size)
on conflict do nothing;

insert into public.product_variants (product_id, color, size, stock)
select p.id, 'Mặc định', 'Free', 50
from public.products p
join public.categories c on c.id = p.category_id and c.slug = 'phu-kien'
on conflict do nothing;

insert into public.posts (title, slug, excerpt, content) values
  ('Chào mừng đến với NOVA', 'chao-mung-den-voi-nova',
   'Thương hiệu thời trang cơ bản, mặc đẹp mỗi ngày.',
   'NOVA ra đời với mong muốn mang đến những món đồ cơ bản, chất lượng tốt, giá hợp lý.

Chúng tôi tập trung vào chất liệu, đường may và form dáng để bạn có thể mặc thoải mái cả ngày.'),
  ('Miễn phí giao hàng cho đơn từ 500K', 'mien-phi-giao-hang-500k',
   'Áp dụng toàn quốc, không cần mã.',
   'Từ hôm nay, mọi đơn hàng có giá trị từ 500.000đ đều được miễn phí giao hàng toàn quốc.

Đơn dưới 500.000đ phí giao hàng đồng giá 30.000đ.'),
  ('Đổi trả 60 ngày, không cần lý do', 'doi-tra-60-ngay',
   'Mua sắm yên tâm với chính sách đổi trả linh hoạt.',
   'Bạn có 60 ngày để đổi size, đổi màu hoặc trả hàng nếu không hài lòng.

Sản phẩm cần còn tem mác và chưa qua giặt.')
on conflict (slug) do nothing;
