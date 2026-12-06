-- Run with: npx supabase test db   (needs the local Supabase stack: npx supabase start)
begin;
select plan(13);

-- Two users: A and B.
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'a@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'b@test.local');

select is(
  (select count(*)::int from public.profiles
    where id in ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')),
  2, 'profile rows are created automatically on sign-up');

-- Act as user A.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);

insert into public.products (id, user_id, name, price, chest, length)
values ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a', 'เสื้อ A', 450, 22, 29);

select lives_ok($$
  insert into public.posts (user_id, product_id, post_type, sale_price, caption)
  values ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'sale', 450, 'x')
$$, 'sale post with a price is accepted');

select throws_ok($$
  insert into public.posts (user_id, product_id, post_type, sale_price, starting_bid, caption)
  values ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'sale', 450, 100, 'x')
$$, '23514', null, 'sale post with auction fields is rejected');

select throws_ok($$
  insert into public.posts (user_id, product_id, post_type, starting_bid, bid_increment, caption)
  values ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'auction', 100, 20, 'x')
$$, '23514', null, 'auction post without a closing time is rejected');

select lives_ok($$
  insert into public.posts (user_id, product_id, post_type, starting_bid, bid_increment, auction_ends_at, caption)
  values ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'auction', 100, 20, now() + interval '2 days', 'x')
$$, 'complete auction post is accepted');

select throws_ok($$
  insert into public.posts (user_id, product_id, post_type, starting_bid, bid_increment, auction_ends_at, scheduled_at, caption)
  values ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'auction', 100, 20,
          now() + interval '1 day', now() + interval '2 days', 'x')
$$, '23514', null, 'auction closing before its scheduled publish time is rejected');

select throws_ok($$
  insert into public.posts (user_id, product_id, post_type, sale_price, caption, include_hashtags, hashtags)
  values ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', 'sale', 450, 'x', false, '{"#vintage"}')
$$, '23514', null, 'hashtags are rejected when the toggle is off');

select throws_ok($$
  insert into public.products (user_id, name) values ('00000000-0000-0000-0000-00000000000b', 'แอบสร้างให้ B')
$$, '42501', null, 'user A cannot create a product owned by user B');

select lives_ok($$
  insert into public.products (user_id, name) values ('00000000-0000-0000-0000-00000000000a', 'ของประมูล ไม่มีราคา')
$$, 'product price may be empty');

-- Act as user B.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000b","role":"authenticated"}', true);

select is((select count(*)::int from public.products), 0, 'user B cannot see user A''s products');
select is((select count(*)::int from public.posts), 0, 'user B cannot see user A''s posts');

select throws_ok($$
  insert into public.posts (user_id, product_id, post_type, sale_price, caption)
  values ('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000001', 'sale', 1, 'x')
$$, '42501', null, 'user B cannot create a post for user A''s product');

select throws_ok($$
  select access_token_encrypted from public.facebook_pages
$$, '42501', null, 'encrypted Facebook tokens are not readable by logged-in users');

select * from finish();
rollback;
