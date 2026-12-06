-- set_post_images(): ordering, product ownership, and RLS.
begin;
select plan(7);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'pa@test.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'pb@test.local');

-- Seed as superuser: two products for A (P1, P2), one image each + a second image on P1.
insert into public.products (id, user_id, name) values
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 'P1'),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 'P2');
insert into public.product_images (id, product_id, storage_path, original_path, mime_type, width, height, size_bytes) values
  ('30000000-0000-0000-0000-000000000011', '20000000-0000-0000-0000-000000000001', 'a/p1/d1', 'a/p1/o1', 'image/jpeg', 1, 1, 1),
  ('30000000-0000-0000-0000-000000000012', '20000000-0000-0000-0000-000000000001', 'a/p1/d2', 'a/p1/o2', 'image/jpeg', 1, 1, 1),
  ('30000000-0000-0000-0000-000000000021', '20000000-0000-0000-0000-000000000002', 'a/p2/d1', 'a/p2/o1', 'image/jpeg', 1, 1, 1);
insert into public.posts (id, user_id, product_id, post_type, sale_price, caption) values
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-000000000001', 'sale', 100, 'x');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);

select lives_ok($$
  select public.set_post_images('40000000-0000-0000-0000-000000000001',
    array['30000000-0000-0000-0000-000000000012', '30000000-0000-0000-0000-000000000011']::uuid[])
$$, 'owner can set images of own post');

select is(
  (select array_agg(product_image_id order by sort_order) from public.post_images
    where post_id = '40000000-0000-0000-0000-000000000001'),
  array['30000000-0000-0000-0000-000000000012', '30000000-0000-0000-0000-000000000011']::uuid[],
  'images are stored in the given order');

select throws_ok($$
  select public.set_post_images('40000000-0000-0000-0000-000000000001',
    array['30000000-0000-0000-0000-000000000021']::uuid[])
$$, '22023', null, 'image from another product is rejected');

select throws_ok($$
  select public.set_post_images('40000000-0000-0000-0000-000000000001',
    array['30000000-0000-0000-0000-000000000011', '30000000-0000-0000-0000-000000000011']::uuid[])
$$, '22023', null, 'duplicate image is rejected');

select throws_ok($$
  select public.set_post_images('40000000-0000-0000-0000-000000000001', array[]::uuid[])
$$, '22023', null, 'empty image list is rejected');

select is(
  (select count(*)::int from public.post_images where post_id = '40000000-0000-0000-0000-000000000001'),
  2, 'failed calls left the previous image list untouched');

-- User B cannot see A's post, so the function reports "not found".
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true);
select throws_ok($$
  select public.set_post_images('40000000-0000-0000-0000-000000000001',
    array['30000000-0000-0000-0000-000000000011']::uuid[])
$$, 'P0002', null, 'another user cannot change images of my post');

select * from finish();
rollback;
