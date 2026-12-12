-- =====================================================================
--  ẢNH MẪU cho sản phẩm, danh mục, bảng tin (ảnh từ Unsplash, miễn phí dùng thương mại)
--  Chạy trong SQL Editor. Sau này thay bằng ảnh thật trong trang Quản trị.
-- =====================================================================
update public.products p set images = v.imgs
from (values
  ('ao-thun-cotton-compact-basic',  array['https://images.unsplash.com/photo-1521572163474-6864f9cf17ab','https://images.unsplash.com/photo-1581655353564-df123a1eb820']),
  ('ao-thun-oversize-graphic-wave', array['https://images.unsplash.com/photo-1627225924765-552d49cf47ad','https://images.unsplash.com/photo-1627225793904-a2f900a6e4cf']),
  ('ao-so-mi-linen-tay-ngan',       array['https://images.unsplash.com/photo-1792007194806-72a27dd975b0','https://images.unsplash.com/photo-1713881842156-3d9ef36418cc']),
  ('ao-so-mi-oxford-dai-tay',       array['https://images.unsplash.com/photo-1604695573706-53170668f6a6','https://images.unsplash.com/photo-1602810316693-3667c854239a']),
  ('quan-short-kaki-everyday',      array['https://images.unsplash.com/photo-1621496503717-095a410e1566','https://images.unsplash.com/photo-1617951907145-53f6eb87a3a3']),
  ('quan-short-chay-bo-2-lop',      array['https://images.unsplash.com/photo-1554139844-af2fc8ad3a3a','https://images.unsplash.com/photo-1559166631-ef208440c75a']),
  ('quan-jogger-ni-bong',           array['https://images.unsplash.com/photo-1588117260148-b47818741c74','https://images.unsplash.com/photo-1506629082955-511b1aa562c8']),
  ('quan-chinos-slim-fit',          array['https://images.unsplash.com/photo-1473966968600-fa801b869a1a','https://images.unsplash.com/photo-1789238052416-d6c439162025']),
  ('ao-polo-the-thao',              array['https://images.unsplash.com/photo-1625910513413-c23b8bb81cba','https://images.unsplash.com/photo-1625910513399-c9fcba54338c']),
  ('mu-luoi-trai-canvas',           array['https://images.unsplash.com/photo-1588850561407-ed78c282e89b','https://images.unsplash.com/photo-1521369909029-2afed882baee']),
  ('tat-co-ngan-combo-3',           array['https://images.unsplash.com/photo-1631180543602-727e1197619d','https://images.unsplash.com/photo-1615486364462-ef6363adbc18']),
  ('tui-tote-vai-bo',               array['https://images.unsplash.com/photo-1544816155-12df9643f363','https://images.unsplash.com/photo-1630381260512-e3fe55c11973'])
) as v(slug, imgs)
where p.slug = v.slug;

update public.categories c set image_url = v.img
from (values
  ('ao-thun',    'https://images.unsplash.com/photo-1622445275463-afa2ab738c34'),
  ('ao-so-mi',   'https://images.unsplash.com/photo-1627686011747-74adda3d2343'),
  ('quan-short', 'https://images.unsplash.com/photo-1697319452360-ee47502e39f6'),
  ('quan-dai',   'https://images.unsplash.com/photo-1601561446301-fecc99036f4b'),
  ('the-thao',   'https://images.unsplash.com/photo-1554139844-af2fc8ad3a3a'),
  ('phu-kien',   'https://images.unsplash.com/photo-1777455163879-92852416eb36')
) as v(slug, img)
where c.slug = v.slug;

update public.posts p set cover_url = v.img
from (values
  ('chao-mung-den-voi-nova',  'https://images.unsplash.com/photo-1489987707025-afc232f7ea0f'),
  ('mien-phi-giao-hang-500k', 'https://images.unsplash.com/photo-1574365569389-a10d488ca3fb'),
  ('doi-tra-60-ngay',         'https://images.unsplash.com/photo-1592728036073-d0ae31a18fdc')
) as v(slug, img)
where p.slug = v.slug;
