-- ChuayPost: initial schema (Phase 1)
-- Tables, enums, constraints, indexes, RLS policies and the private image bucket.
-- See the architecture plan, section 4.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.product_status as enum ('available', 'reserved', 'sold', 'archived');
create type public.post_type as enum ('sale', 'auction');
create type public.post_status as enum ('draft', 'scheduled', 'publishing', 'published', 'failed');

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 100),
  shop_name text check (char_length(shop_name) <= 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile row automatically when a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- facebook_pages
-- ---------------------------------------------------------------------------
create table public.facebook_pages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  fb_page_id text not null,
  page_name text not null,
  access_token_encrypted text not null,
  token_expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, fb_page_id)
);

create trigger facebook_pages_set_updated_at
  before update on public.facebook_pages
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- products
-- ---------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  price numeric(10, 2) check (price >= 0),           -- nullable: auction-only items
  chest numeric(5, 1) check (chest > 0),              -- inches
  length numeric(5, 1) check (length > 0),            -- inches
  notes text check (char_length(notes) <= 2000),
  status public.product_status not null default 'available',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index products_user_status_created_idx
  on public.products (user_id, status, created_at desc);

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- product_images
-- ---------------------------------------------------------------------------
create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  storage_path text not null unique,
  original_path text not null,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp')),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  size_bytes integer not null check (size_bytes > 0),
  sort_order smallint not null default 0,
  is_main boolean not null default false,
  created_at timestamptz not null default now()
);

create index product_images_product_idx on public.product_images (product_id, sort_order);
-- At most one main image per product.
create unique index product_images_one_main_idx
  on public.product_images (product_id) where is_main;

-- ---------------------------------------------------------------------------
-- ai_generations
-- ---------------------------------------------------------------------------
create table public.ai_generations (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  post_type public.post_type not null,
  include_hashtags boolean not null default false,
  input_snapshot jsonb not null,
  model text not null,
  prompt_version text not null,
  detected_attributes jsonb,
  description_th text not null,
  caption_th text not null,
  hashtags text[] not null default '{}',
  input_tokens integer check (input_tokens >= 0),
  output_tokens integer check (output_tokens >= 0),
  created_at timestamptz not null default now(),
  constraint ai_generations_hashtags_toggle
    check (include_hashtags or cardinality(hashtags) = 0)
);

create index ai_generations_product_idx on public.ai_generations (product_id, created_at desc);

-- ---------------------------------------------------------------------------
-- posts
-- ---------------------------------------------------------------------------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  facebook_page_id uuid references public.facebook_pages (id) on delete set null,
  ai_generation_id uuid references public.ai_generations (id) on delete set null,
  post_type public.post_type not null,
  sale_price numeric(10, 2) check (sale_price >= 0),
  starting_bid numeric(10, 2) check (starting_bid > 0),
  bid_increment numeric(10, 2) check (bid_increment > 0),
  auction_ends_at timestamptz,
  caption text not null,
  include_hashtags boolean not null default false,
  hashtags text[] not null default '{}',
  status public.post_status not null default 'draft',
  scheduled_at timestamptz,
  published_at timestamptz,
  fb_post_id text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Each post type has exactly its own fields.
  constraint posts_type_fields check (
    (post_type = 'sale'
      and sale_price is not null
      and starting_bid is null and bid_increment is null and auction_ends_at is null)
    or
    (post_type = 'auction'
      and starting_bid is not null and bid_increment is not null and auction_ends_at is not null
      and sale_price is null)
  ),
  -- An auction must not close before it is published.
  constraint posts_auction_after_schedule check (
    scheduled_at is null or auction_ends_at is null or auction_ends_at > scheduled_at
  ),
  constraint posts_hashtags_toggle check (include_hashtags or cardinality(hashtags) = 0),
  constraint posts_scheduled_fields check (
    status <> 'scheduled' or (scheduled_at is not null and facebook_page_id is not null)
  ),
  constraint posts_published_fields check (
    status <> 'published' or (fb_post_id is not null and published_at is not null)
  )
);

create index posts_user_status_created_idx on public.posts (user_id, status, created_at desc);
create index posts_product_idx on public.posts (product_id);
create index posts_auction_ends_idx on public.posts (auction_ends_at) where post_type = 'auction';

create trigger posts_set_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- post_images (which images, in which order, go into a post)
-- ---------------------------------------------------------------------------
create table public.post_images (
  post_id uuid not null references public.posts (id) on delete cascade,
  product_image_id uuid not null references public.product_images (id) on delete restrict,
  sort_order smallint not null,
  primary key (post_id, product_image_id)
);

-- ---------------------------------------------------------------------------
-- publish_attempts (audit log of Facebook calls)
-- ---------------------------------------------------------------------------
create table public.publish_attempts (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  action text not null check (action in ('publish', 'schedule', 'sync_status', 'cancel')),
  success boolean not null,
  fb_response jsonb,
  error_code text,
  error_message text,
  created_at timestamptz not null default now()
);

create index publish_attempts_post_idx on public.publish_attempts (post_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.facebook_pages enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.ai_generations enable row level security;
alter table public.posts enable row level security;
alter table public.post_images enable row level security;
alter table public.publish_attempts enable row level security;

-- Ownership helpers (security definer so they can be used inside policies
-- without recursive RLS checks).
create or replace function public.owns_product(p_product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.products
    where id = p_product_id and user_id = (select auth.uid())
  );
$$;

create or replace function public.owns_post(p_post_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.posts
    where id = p_post_id and user_id = (select auth.uid())
  );
$$;

create or replace function public.owns_product_image(p_image_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.product_images i
    join public.products p on p.id = i.product_id
    where i.id = p_image_id and p.user_id = (select auth.uid())
  );
$$;

create or replace function public.owns_facebook_page(p_page_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.facebook_pages
    where id = p_page_id and user_id = (select auth.uid())
  );
$$;

-- profiles: a user sees and edits only their own profile (created by trigger).
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- facebook_pages: readable/deletable by owner. Rows are written only by the
-- server with the service-role key (tokens are encrypted server-side).
create policy "facebook_pages_select_own" on public.facebook_pages
  for select to authenticated using (user_id = (select auth.uid()));
create policy "facebook_pages_delete_own" on public.facebook_pages
  for delete to authenticated using (user_id = (select auth.uid()));
-- Hide the encrypted token column from browser-facing roles entirely.
revoke select on public.facebook_pages from anon, authenticated;
grant select (id, user_id, fb_page_id, page_name, token_expires_at, is_active, created_at, updated_at)
  on public.facebook_pages to authenticated;

-- products
create policy "products_all_own" on public.products
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- product_images
create policy "product_images_all_own" on public.product_images
  for all to authenticated
  using (public.owns_product(product_id))
  with check (public.owns_product(product_id));

-- ai_generations: readable by owner; inserted by the server after calling OpenAI.
create policy "ai_generations_select_own" on public.ai_generations
  for select to authenticated using (public.owns_product(product_id));
create policy "ai_generations_insert_own" on public.ai_generations
  for insert to authenticated with check (public.owns_product(product_id));

-- posts: the referenced product, page and generation must also be the user's.
create policy "posts_select_own" on public.posts
  for select to authenticated using (user_id = (select auth.uid()));
create policy "posts_delete_own" on public.posts
  for delete to authenticated using (user_id = (select auth.uid()));
create policy "posts_insert_own" on public.posts
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and public.owns_product(product_id)
    and (facebook_page_id is null or public.owns_facebook_page(facebook_page_id))
  );
create policy "posts_update_own" on public.posts
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and public.owns_product(product_id)
    and (facebook_page_id is null or public.owns_facebook_page(facebook_page_id))
  );

-- post_images: both the post and the image must belong to the user.
create policy "post_images_all_own" on public.post_images
  for all to authenticated
  using (public.owns_post(post_id))
  with check (public.owns_post(post_id) and public.owns_product_image(product_image_id));

-- publish_attempts: read-only for owners; written by the server.
create policy "publish_attempts_select_own" on public.publish_attempts
  for select to authenticated using (public.owns_post(post_id));

-- ---------------------------------------------------------------------------
-- Storage: private bucket for product images
-- Path convention: {user_id}/{product_id}/{original|display}/{image_id}.{ext}
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  false,
  10485760, -- 10 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "product_images_storage_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "product_images_storage_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "product_images_storage_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "product_images_storage_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
