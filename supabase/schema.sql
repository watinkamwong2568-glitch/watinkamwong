-- StockFlow Inventory Management System — Supabase PostgreSQL Schema, RLS, Atomic RPC & Realtime
-- Run this script once in Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql/new)

create extension if not exists pgcrypto;

-- 1. Tables
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 254),
  active_store_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  branch_code text not null check (char_length(branch_code) between 1 and 40),
  owner_id uuid not null references auth.users(id) on delete cascade,
  invite_code text not null unique check (invite_code ~ '^[A-Za-z0-9_-]{4,32}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  drop constraint if exists profiles_active_store_fkey;
alter table public.profiles
  add constraint profiles_active_store_fkey
  foreign key (active_store_id) references public.stores(id) on delete set null;

create table if not exists public.store_members (
  store_id uuid not null references public.stores(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 120),
  role text not null check (role in ('owner', 'manager', 'staff')),
  joined_at timestamptz not null default now(),
  primary key (store_id, user_id)
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  sku text not null check (char_length(sku) between 1 and 64),
  barcode text not null check (char_length(barcode) between 1 and 128),
  name text not null check (char_length(name) between 1 and 180),
  category text not null check (char_length(category) between 1 and 80),
  unit text not null check (char_length(unit) between 1 and 32),
  quantity numeric not null default 0 check (quantity >= 0),
  min_stock numeric not null default 0 check (min_stock >= 0),
  cost_price numeric not null default 0 check (cost_price >= 0),
  sell_price numeric not null default 0 check (sell_price >= 0),
  location text not null default '' check (char_length(location) <= 64),
  supplier text not null default '' check (char_length(supplier) <= 120),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_store_name on public.products (store_id, name);
create index if not exists idx_products_store_barcode on public.products (store_id, barcode);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  product_sku text not null,
  product_name text not null,
  type text not null check (type in ('INITIAL', 'IN', 'OUT', 'ADJUST')),
  delta numeric not null,
  previous_quantity numeric not null check (previous_quantity >= 0),
  new_quantity numeric not null check (new_quantity >= 0),
  reference text not null default '' check (char_length(reference) <= 100),
  note text not null default '' check (char_length(note) <= 300),
  performed_by_uid uuid not null references auth.users(id),
  performed_by_name text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_movements_store_created on public.stock_movements (store_id, created_at desc);

-- 2. Membership Helper Functions
create or replace function public.is_store_member(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.store_members m
    where m.store_id = p_store_id and m.user_id = auth.uid()
  );
$$;

create or replace function public.is_store_manager_or_owner(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.store_members m
    where m.store_id = p_store_id
      and m.user_id = auth.uid()
      and m.role in ('owner', 'manager')
  );
$$;

-- 3. Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.stores enable row level security;
alter table public.store_members enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;

-- Profiles: strictly own record
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (id = auth.uid());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

-- Stores: members can read, managers/owners can update
drop policy if exists "stores_select_member" on public.stores;
create policy "stores_select_member" on public.stores
  for select using (public.is_store_member(id));

drop policy if exists "stores_update_manager" on public.stores;
create policy "stores_update_manager" on public.stores
  for update using (public.is_store_manager_or_owner(id))
  with check (public.is_store_manager_or_owner(id));

-- Store Members
drop policy if exists "members_select_member" on public.store_members;
create policy "members_select_member" on public.store_members
  for select using (public.is_store_member(store_id));

drop policy if exists "members_update_manager" on public.store_members;
create policy "members_update_manager" on public.store_members
  for update using (public.is_store_manager_or_owner(store_id) and role <> 'owner')
  with check (public.is_store_manager_or_owner(store_id) and role in ('manager', 'staff'));

drop policy if exists "members_delete_manager" on public.store_members;
create policy "members_delete_manager" on public.store_members
  for delete using (
    public.is_store_manager_or_owner(store_id)
    and role <> 'owner'
    and user_id <> auth.uid()
  );

-- Products
drop policy if exists "products_select_member" on public.products;
create policy "products_select_member" on public.products
  for select using (public.is_store_member(store_id));

drop policy if exists "products_insert_member" on public.products;
create policy "products_insert_member" on public.products
  for insert with check (public.is_store_member(store_id) and created_by = auth.uid());

drop policy if exists "products_update_member" on public.products;
create policy "products_update_member" on public.products
  for update using (public.is_store_member(store_id))
  with check (public.is_store_member(store_id));

drop policy if exists "products_delete_manager" on public.products;
create policy "products_delete_manager" on public.products
  for delete using (public.is_store_manager_or_owner(store_id));

-- Stock Movements (immutable audit log)
drop policy if exists "movements_select_member" on public.stock_movements;
create policy "movements_select_member" on public.stock_movements
  for select using (public.is_store_member(store_id));

drop policy if exists "movements_insert_member" on public.stock_movements;
create policy "movements_insert_member" on public.stock_movements
  for insert with check (
    public.is_store_member(store_id) and performed_by_uid = auth.uid()
  );

-- 4. Atomic RPC Functions
create or replace function public.create_store_workspace(
  p_name text,
  p_branch_code text,
  p_display_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_store_id uuid;
  v_invite text;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  v_invite := 'SF' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.stores (name, branch_code, owner_id, invite_code)
  values (trim(p_name), trim(p_branch_code), v_uid, v_invite)
  returning id into v_store_id;

  insert into public.store_members (store_id, user_id, display_name, role)
  values (v_store_id, v_uid, coalesce(nullif(trim(p_display_name), ''), 'ผู้จัดการร้าน'), 'owner');

  update public.profiles
  set active_store_id = v_store_id,
      display_name = coalesce(nullif(trim(p_display_name), ''), display_name),
      updated_at = now()
  where id = v_uid;

  return v_store_id;
end;
$$;

create or replace function public.join_store_by_invite(
  p_invite_code text,
  p_display_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_store_id uuid;
begin
  if v_uid is null then
    raise exception 'Unauthorized';
  end if;

  select id into v_store_id
  from public.stores
  where upper(invite_code) = upper(trim(p_invite_code))
  limit 1;

  if v_store_id is null then
    raise exception 'ไม่พบรหัสเชิญคลังสินค้านี้ กรุณาตรวจสอบอีกครั้ง';
  end if;

  insert into public.store_members (store_id, user_id, display_name, role)
  values (v_store_id, v_uid, coalesce(nullif(trim(p_display_name), ''), 'พนักงาน'), 'staff')
  on conflict (store_id, user_id) do nothing;

  update public.profiles
  set active_store_id = v_store_id,
      updated_at = now()
  where id = v_uid;

  return v_store_id;
end;
$$;

create or replace function public.create_product_with_initial_stock(
  p_store_id uuid,
  p_sku text,
  p_barcode text,
  p_name text,
  p_category text,
  p_unit text,
  p_quantity numeric,
  p_min_stock numeric,
  p_cost_price numeric,
  p_sell_price numeric,
  p_location text,
  p_supplier text,
  p_staff_name text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_product_id uuid;
  v_qty numeric := greatest(0, coalesce(p_quantity, 0));
begin
  if v_uid is null or not public.is_store_member(p_store_id) then
    raise exception 'ไม่มีสิทธิ์เพิ่มสินค้าในคลังนี้';
  end if;

  insert into public.products (
    store_id, sku, barcode, name, category, unit,
    quantity, min_stock, cost_price, sell_price, location, supplier, created_by
  )
  values (
    p_store_id, trim(p_sku), trim(p_barcode), trim(p_name), trim(p_category), trim(p_unit),
    v_qty, greatest(0, coalesce(p_min_stock, 0)),
    greatest(0, coalesce(p_cost_price, 0)), greatest(0, coalesce(p_sell_price, 0)),
    coalesce(trim(p_location), ''), coalesce(trim(p_supplier), ''), v_uid
  )
  returning id into v_product_id;

  insert into public.stock_movements (
    store_id, product_id, product_sku, product_name, type,
    delta, previous_quantity, new_quantity, reference, note,
    performed_by_uid, performed_by_name
  )
  values (
    p_store_id, v_product_id, trim(p_sku), trim(p_name), 'INITIAL',
    v_qty, 0, v_qty, 'INITIAL-STOCK', 'บันทึกยอดตั้งต้นสินค้าใหม่เข้าระบบ',
    v_uid, coalesce(nullif(trim(p_staff_name), ''), 'พนักงาน')
  );

  return v_product_id;
end;
$$;

create or replace function public.record_stock_movement(
  p_store_id uuid,
  p_product_id uuid,
  p_type text,
  p_amount numeric,
  p_reference text,
  p_note text,
  p_staff_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_prod record;
  v_prev numeric;
  v_delta numeric;
  v_next numeric;
begin
  if v_uid is null or not public.is_store_member(p_store_id) then
    raise exception 'ไม่มีสิทธิ์ทำรายการในคลังสินค้านี้';
  end if;

  select * into v_prod
  from public.products
  where id = p_product_id and store_id = p_store_id
  for update;

  if not found then
    raise exception 'ไม่พบสินค้านี้ในคลังสินค้า';
  end if;

  v_prev := coalesce(v_prod.quantity, 0);

  if p_type = 'IN' then
    if p_amount <= 0 then
      raise exception 'จำนวนรับเข้าต้องมากกว่า 0';
    end if;
    v_delta := p_amount;
    v_next := v_prev + v_delta;
  elsif p_type = 'OUT' then
    if p_amount <= 0 then
      raise exception 'จำนวนเบิกจ่ายต้องมากกว่า 0';
    end if;
    if p_amount > v_prev then
      raise exception 'สต็อกคงเหลือไม่เพียงพอ (คงเหลือ % %)', v_prev, v_prod.unit;
    end if;
    v_delta := -p_amount;
    v_next := v_prev + v_delta;
  elsif p_type = 'ADJUST' then
    if p_amount < 0 then
      raise exception 'จำนวนปรับยอดต้องไม่ติดลบ';
    end if;
    v_delta := p_amount - v_prev;
    v_next := p_amount;
  else
    raise exception 'ประเภทรายการไม่ถูกต้อง';
  end if;

  update public.products
  set quantity = v_next,
      updated_at = now()
  where id = p_product_id;

  insert into public.stock_movements (
    store_id, product_id, product_sku, product_name, type,
    delta, previous_quantity, new_quantity, reference, note,
    performed_by_uid, performed_by_name
  )
  values (
    p_store_id, p_product_id, v_prod.sku, v_prod.name, p_type,
    v_delta, v_prev, v_next, coalesce(trim(p_reference), ''), coalesce(trim(p_note), ''),
    v_uid, coalesce(nullif(trim(p_staff_name), ''), 'พนักงาน')
  );

  return jsonb_build_object('previousQuantity', v_prev, 'newQuantity', v_next);
end;
$$;

-- 5. Enable Supabase Realtime on Core Tables
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stores'
  ) then
    alter publication supabase_realtime add table public.stores;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'store_members'
  ) then
    alter publication supabase_realtime add table public.store_members;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'products'
  ) then
    alter publication supabase_realtime add table public.products;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'stock_movements'
  ) then
    alter publication supabase_realtime add table public.stock_movements;
  end if;
end $$;
