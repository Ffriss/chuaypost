-- Phase 6: drafts.

-- The user-edited post body (AI text after review). The final `caption` is
-- always composed by the server from body + code-generated facts block +
-- auction warning + hashtags, so prices and the warning cannot be hand-edited.
alter table public.posts
  add column body text not null default ''
  check (char_length(body) <= 5000);

-- Replace a post's image list (order = array order) in one transaction.
-- SECURITY INVOKER: runs with the caller's rights, so RLS still applies.
create or replace function public.set_post_images(p_post_id uuid, p_image_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_product_id uuid;
begin
  select product_id into v_product_id from public.posts where id = p_post_id;
  if v_product_id is null then
    raise exception 'post not found' using errcode = 'P0002';
  end if;

  if cardinality(p_image_ids) is null or cardinality(p_image_ids) = 0
     or cardinality(p_image_ids) > 10 then
    raise exception 'a post needs 1 to 10 images' using errcode = '22023';
  end if;

  if (select count(distinct x) from unnest(p_image_ids) as x) <> cardinality(p_image_ids) then
    raise exception 'duplicate image' using errcode = '22023';
  end if;

  -- Every image must belong to the post's product.
  if exists (
    select 1
    from unnest(p_image_ids) as x(id)
    left join public.product_images pi on pi.id = x.id
    where pi.id is null or pi.product_id <> v_product_id
  ) then
    raise exception 'image does not belong to this product' using errcode = '22023';
  end if;

  delete from public.post_images where post_id = p_post_id;
  insert into public.post_images (post_id, product_image_id, sort_order)
  select p_post_id, t.id, (t.ord - 1)::smallint
  from unnest(p_image_ids) with ordinality as t(id, ord);
end;
$$;

revoke execute on function public.set_post_images(uuid, uuid[]) from public, anon;
grant execute on function public.set_post_images(uuid, uuid[]) to authenticated;
