-- Sirunalli Database Schema & RLS Policies
-- Run this in your Supabase SQL Editor

create extension if not exists "pgcrypto";

-- 1. Profiles table linked to auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  email text not null,
  mobile text unique,
  email_hash text,
  mobile_hash text,
  created_at timestamptz not null default now()
);

-- 2. Categories table
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique
);

-- 3. Products table
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  price integer not null check (price >= 0),
  image_url text not null,
  stock integer not null default 0 check (stock >= 0),
  category_id uuid not null references public.categories(id) on delete restrict,
  description text not null default '',
  maker_story text not null default '',
  ingredients text not null default '',
  shelf_life text not null default '',
  delivery_estimate text not null default '',
  created_at timestamptz not null default now()
);

-- Upgrade path for databases created before product detail fields existed.
alter table public.products
  add column if not exists stock integer not null default 0 check (stock >= 0),
  add column if not exists description text not null default '',
  add column if not exists maker_story text not null default '',
  add column if not exists ingredients text not null default '',
  add column if not exists shelf_life text not null default '',
  add column if not exists delivery_estimate text not null default '';

create index if not exists products_category_idx on public.products(category_id);
create index if not exists products_created_idx on public.products(created_at desc);

-- Inventory changes happen inside PostgreSQL so concurrent checkouts cannot
-- sell the same final unit. These functions return false when stock is short.
create or replace function public.decrement_product_stock(
  p_product_id uuid,
  p_quantity integer
) returns boolean
language plpgsql
as $$
begin
  if p_quantity < 1 then
    raise exception 'Quantity must be a whole number greater than zero';
  end if;

  update public.products
  set stock = stock - p_quantity
  where id = p_product_id and stock >= p_quantity;

  return found;
end;
$$;

create or replace function public.restore_product_stock(
  p_product_id uuid,
  p_quantity integer
) returns void
language plpgsql
as $$
begin
  if p_quantity < 1 then
    raise exception 'Quantity must be a whole number greater than zero';
  end if;

  update public.products
  set stock = stock + p_quantity
  where id = p_product_id;
end;
$$;

-- 3b. Product variants (weight/pack sizes with their own price and stock)
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  label text not null,
  price integer not null check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  sort_order integer not null default 0,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (product_id, label)
);

create index if not exists product_variants_product_idx
  on public.product_variants(product_id, sort_order);

create or replace function public.decrement_variant_stock(
  p_variant_id uuid,
  p_quantity integer
) returns boolean
language plpgsql
as $$
declare
  v_product_id uuid;
begin
  if p_quantity < 1 then
    raise exception 'Quantity must be a whole number greater than zero';
  end if;

  update public.product_variants
  set stock = stock - p_quantity
  where id = p_variant_id and stock >= p_quantity
  returning product_id into v_product_id;

  if not found then
    return false;
  end if;

  update public.products p
  set stock = (select coalesce(sum(v.stock), 0) from public.product_variants v where v.product_id = v_product_id)
  where p.id = v_product_id;
  return true;
end;
$$;

create or replace function public.restore_variant_stock(
  p_variant_id uuid,
  p_quantity integer
) returns void
language plpgsql
as $$
declare
  v_product_id uuid;
begin
  if p_quantity < 1 then
    raise exception 'Quantity must be a whole number greater than zero';
  end if;

  update public.product_variants
  set stock = stock + p_quantity
  where id = p_variant_id
  returning product_id into v_product_id;

  if found then
    update public.products p
    set stock = (select coalesce(sum(v.stock), 0) from public.product_variants v where v.product_id = v_product_id)
    where p.id = v_product_id;
  end if;
end;
$$;

-- 4. OTP verifications (server-only via service_role)
create table if not exists public.otp_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  purpose text not null check (purpose in ('signup', 'reset')),
  otp_hash text not null,
  attempts integer not null default 0,
  max_attempts integer not null default 5,
  used boolean not null default false,
  payload jsonb,
  expires_at timestamptz not null,
  last_sent_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (email, purpose)
);

-- 5. Rate limiting table (server-only via service_role)
create table if not exists public.rate_limits (
  key text primary key,
  count integer not null default 1,
  window_start timestamptz not null default now()
);

-- Enable Row Level Security on all tables
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.otp_codes enable row level security;
alter table public.rate_limits enable row level security;

-- Profiles RLS: users can read, insert, and update only their own profile
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Categories RLS: publicly readable
drop policy if exists "Categories are publicly readable" on public.categories;
create policy "Categories are publicly readable"
  on public.categories for select
  to anon, authenticated
  using (true);

-- Products RLS: publicly readable
drop policy if exists "Products are publicly readable" on public.products;
create policy "Products are publicly readable"
  on public.products for select
  to anon, authenticated
  using (true);

-- Product variants RLS: publicly readable
alter table public.product_variants enable row level security;

drop policy if exists "Product variants are publicly readable" on public.product_variants;
create policy "Product variants are publicly readable"
  on public.product_variants for select
  to anon, authenticated
  using (true);

-- 6. Orders & Order Items
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  mobile text not null,
  address_line text not null,
  city text not null,
  state text not null,
  pincode text not null,
  payment_method text not null check (payment_method in ('upi', 'credit_card', 'debit_card', 'net_banking')),
  subtotal integer not null check (subtotal >= 0),
  delivery_fee integer not null check (delivery_fee >= 0),
  total integer not null check (total >= 0),
  customer_data_hash text,
  status text not null default 'placed',
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  variant_id uuid references public.product_variants(id) on delete set null,
  variant_label text,
  product_name text not null,
  unit_price integer not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0)
);

-- Upgrade path for order_items created before variants existed.
alter table public.order_items
  add column if not exists variant_id uuid references public.product_variants(id) on delete set null,
  add column if not exists variant_label text;

create index if not exists order_items_order_idx on public.order_items(order_id);

alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Users can view own orders" on public.orders;
create policy "Users can view own orders"
  on public.orders for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can view own order items" on public.order_items;
create policy "Users can view own order items"
  on public.order_items for select
  to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_id and o.user_id = auth.uid()
    )
  );

-- 7. Additional Admin accounts (server-only via service_role)
create table if not exists public.admins (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  invited_by text,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

-- 7. Customer feedback (admins read/manage through the service role)
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  name text not null default '',
  email text not null default '',
  order_id uuid references public.orders(id) on delete set null,
  rating integer not null check (rating between 1 and 5),
  message text not null default '',
  status text not null default 'new' check (status in ('new', 'read', 'archived')),
  admin_note text,
  created_at timestamptz not null default now()
);

create index if not exists feedback_created_idx on public.feedback(created_at desc);
create index if not exists feedback_user_idx on public.feedback(user_id);

alter table public.feedback enable row level security;

drop policy if exists "Users can insert own feedback" on public.feedback;
create policy "Users can insert own feedback"
  on public.feedback for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and (
      order_id is null
      or exists (
        select 1 from public.orders o
        where o.id = order_id and o.user_id = auth.uid()
      )
    )
  );

drop policy if exists "Users can view own feedback" on public.feedback;
create policy "Users can view own feedback"
  on public.feedback for select
  to authenticated
  using (auth.uid() = user_id);

-- 8. Editable storefront content (single 'storefront' key holds a JSON document)
create table if not exists public.site_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

drop policy if exists "Site settings are publicly readable" on public.site_settings;
create policy "Site settings are publicly readable"
  on public.site_settings for select
  to anon, authenticated
  using (true);

-- 9. Admin audit trail (service-role only, no RLS policies on purpose)
create table if not exists public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_email text not null,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_log_created_idx
  on public.admin_audit_log(created_at desc);

alter table public.admin_audit_log enable row level security;
