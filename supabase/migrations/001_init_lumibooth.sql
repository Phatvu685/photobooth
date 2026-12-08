-- ============================================================================
-- LumiBooth — Bunny Cloud Studio
-- Supabase PostgreSQL Schema, RLS Policies, Triggers & Storage Buckets
-- Run this once in Supabase Dashboard -> SQL Editor
-- ============================================================================

create extension if not exists pgcrypto;

-- Non-exposed schema for internal RLS helper functions
create schema if not exists private;
revoke all on schema private from public;

-- ============================================================================
-- 1. PROFILES (extends auth.users for Account Management & RBAC)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null unique,
  phone text,
  studio_name text not null default 'Thành viên LumiBooth',
  initials text not null default 'LB',
  provider text not null default 'email' check (provider in ('email', 'google')),
  role text not null default 'customer' check (role in ('customer', 'staff', 'admin')),
  status text not null default 'active' check (status in ('active', 'locked')),
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_profiles_status on public.profiles (status);
create index if not exists idx_profiles_created_at on public.profiles (created_at desc);

-- ============================================================================
-- 2. INTERNAL ROLE HELPERS (in private schema, never exposed via Data API)
-- ============================================================================
create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
      and status = 'active'
  );
$$;

create or replace function private.is_staff_or_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role in ('admin', 'staff')
      and status = 'active'
  );
$$;

create or replace function private.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and status = 'active'
  );
$$;

revoke all on function private.is_admin() from public;
revoke all on function private.is_staff_or_admin() from public;
revoke all on function private.is_active_user() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.is_staff_or_admin() to authenticated;
grant execute on function private.is_active_user() to authenticated;

-- ============================================================================
-- 3. CUSTOMERS (CRM)
-- ============================================================================
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id) on delete set null,
  full_name text not null,
  phone text not null default '',
  email text,
  tier text not null default 'Mới' check (tier in ('Mới', 'Thân thiết', 'VIP')),
  total_visits integer not null default 0 check (total_visits >= 0),
  total_spent integer not null default 0 check (total_spent >= 0),
  last_visit_at timestamptz,
  source text not null default 'Studio' check (source in ('Studio', 'Đặt lịch', 'Google', 'Thêm thủ công')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_profile_id on public.customers (profile_id);
create index if not exists idx_customers_email on public.customers (lower(email));
create index if not exists idx_customers_tier on public.customers (tier);
create index if not exists idx_customers_created_at on public.customers (created_at desc);

-- ============================================================================
-- 4. BOOKINGS (from Homepage BookingModal)
-- ============================================================================
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references public.customers (id) on delete set null,
  full_name text not null,
  contact text not null,
  event_type text not null,
  event_date text not null default 'Chưa chọn ngày',
  note text,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists idx_bookings_status on public.bookings (status);
create index if not exists idx_bookings_created_at on public.bookings (created_at desc);

-- ============================================================================
-- 5. FRAME TEMPLATES & CUSTOM STICKERS
-- ============================================================================
create table if not exists public.frame_templates (
  id text primary key,
  name text not null,
  subtitle text not null default '',
  layout text not null default '4-cut' check (layout in ('2-cut', '3-cut', '4-cut', 'custom')),
  cuts integer not null default 4 check (cuts >= 1 and cuts <= 12),
  badge text not null default 'Custom',
  aspect_ratio_label text,
  bg_color text not null default '#FFFFFF',
  border_color text not null default '#F4BBD5',
  accent_color text not null default '#EC65A9',
  frame_image_url text,
  slots_json jsonb not null default '[]'::jsonb,
  is_default boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_frame_templates_layout on public.frame_templates (layout);

create table if not exists public.custom_stickers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  image_url text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 6. PHOTO SESSIONS, CAPTURES & AI JOBS
-- ============================================================================
create table if not exists public.booths (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  room text not null default 'Phòng 1',
  camera text not null default '4K Studio Cam',
  printer text not null default 'DNP DS620',
  paper_percent integer not null default 100 check (paper_percent >= 0 and paper_percent <= 100),
  status text not null default 'ready' check (status in ('ready', 'busy', 'printing', 'maintenance')),
  today_sessions integer not null default 0,
  today_revenue integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.pricing_packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  layout text not null default '4-cut',
  prints integer not null default 2,
  includes_qr boolean not null default true,
  includes_video boolean not null default false,
  includes_ai boolean not null default true,
  price integer not null default 70000 check (price >= 0),
  badge text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.photo_sessions (
  id uuid primary key default gen_random_uuid(),
  share_code text not null unique default encode(gen_random_bytes(5), 'hex'),
  user_id uuid references public.profiles (id) on delete set null,
  customer_id uuid references public.customers (id) on delete set null,
  booth_id uuid references public.booths (id) on delete set null,
  frame_id text references public.frame_templates (id) on delete set null,
  strip_image_url text,
  ai_caption text,
  expires_at timestamptz not null default (now() + interval '14 days'),
  created_at timestamptz not null default now()
);

create index if not exists idx_photo_sessions_user_id on public.photo_sessions (user_id);
create index if not exists idx_photo_sessions_share_code on public.photo_sessions (share_code);

create table if not exists public.captured_photos (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.photo_sessions (id) on delete cascade,
  slot_index integer not null default 0,
  original_url text not null,
  ai_processed_url text,
  filter_preset text,
  created_at timestamptz not null default now()
);

create index if not exists idx_captured_photos_session_id on public.captured_photos (session_id);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references public.photo_sessions (id) on delete set null,
  customer_id uuid references public.customers (id) on delete set null,
  booth_id uuid references public.booths (id) on delete set null,
  package_name text not null,
  frame_name text not null,
  payment_method text not null default 'VietQR' check (payment_method in ('VietQR', 'MoMo', 'Tiền mặt')),
  amount integer not null default 0 check (amount >= 0),
  status text not null default 'paid' check (status in ('paid', 'printing', 'refunded')),
  created_at timestamptz not null default now()
);

create index if not exists idx_orders_created_at on public.orders (created_at desc);

create table if not exists public.ai_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  session_id uuid references public.photo_sessions (id) on delete set null,
  task_type text not null check (task_type in ('retouch', 'background', 'stylize', 'pose_suggest', 'caption', 'frame_assist')),
  prompt text,
  input_url text,
  output_url text,
  result_json jsonb,
  status text not null default 'done' check (status in ('queued', 'processing', 'done', 'failed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_jobs_user_id on public.ai_jobs (user_id);
create index if not exists idx_ai_jobs_created_at on public.ai_jobs (created_at desc);

-- ============================================================================
-- 7. AUTO-CREATE PROFILE & CUSTOMER ON AUTH SIGNUP
-- ============================================================================
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_provider text;
  v_initials text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'name'), ''),
    split_part(coalesce(new.email, 'user'), '@', 1)
  );
  v_provider := case
    when coalesce(new.raw_app_meta_data ->> 'provider', 'email') = 'google' then 'google'
    else 'email'
  end;
  v_initials := upper(left(v_name, 2));

  insert into public.profiles (id, full_name, email, studio_name, initials, provider, role, status, last_login_at)
  values (
    new.id,
    v_name,
    lower(new.email),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'studio_name'), ''), case when v_provider = 'google' then 'Tài khoản Google' else 'Thành viên LumiBooth' end),
    v_initials,
    v_provider,
    'customer',
    'active',
    now()
  )
  on conflict (id) do update
  set last_login_at = now(), updated_at = now();

  insert into public.customers (profile_id, full_name, email, phone, source, total_visits, last_visit_at)
  values (
    new.id,
    v_name,
    lower(new.email),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    case when v_provider = 'google' then 'Google' else 'Studio' end,
    1,
    now()
  )
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ============================================================================
-- 8. ENABLE ROW LEVEL SECURITY & POLICIES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.bookings enable row level security;
alter table public.frame_templates enable row level security;
alter table public.custom_stickers enable row level security;
alter table public.booths enable row level security;
alter table public.pricing_packages enable row level security;
alter table public.photo_sessions enable row level security;
alter table public.captured_photos enable row level security;
alter table public.orders enable row level security;
alter table public.ai_jobs enable row level security;

-- Explicit grants for Supabase Data API
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select on public.frame_templates, public.pricing_packages, public.photo_sessions to anon;
grant insert on public.bookings to anon;

-- PROFILES policies
create policy "profiles_select_own_or_staff" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id or private.is_staff_or_admin());

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id and status = 'active')
  with check ((select auth.uid()) = id and role = (select role from public.profiles where id = (select auth.uid())));

create policy "profiles_admin_all" on public.profiles
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

-- CUSTOMERS policies
create policy "customers_staff_admin_all" on public.customers
  for all to authenticated
  using (private.is_staff_or_admin())
  with check (private.is_staff_or_admin());

create policy "customers_select_own" on public.customers
  for select to authenticated
  using (profile_id = (select auth.uid()));

-- BOOKINGS policies
create policy "bookings_public_insert" on public.bookings
  for insert to anon, authenticated
  with check (true);

create policy "bookings_staff_admin_all" on public.bookings
  for all to authenticated
  using (private.is_staff_or_admin())
  with check (private.is_staff_or_admin());

-- FRAME TEMPLATES policies
create policy "frames_public_select" on public.frame_templates
  for select to anon, authenticated
  using (true);

create policy "frames_staff_admin_write" on public.frame_templates
  for all to authenticated
  using (private.is_staff_or_admin())
  with check (private.is_staff_or_admin());

-- CUSTOM STICKERS policies
create policy "stickers_authenticated_select" on public.custom_stickers
  for select to authenticated
  using (true);

create policy "stickers_staff_admin_write" on public.custom_stickers
  for all to authenticated
  using (private.is_staff_or_admin())
  with check (private.is_staff_or_admin());

-- PRICING PACKAGES & BOOTHS & ORDERS policies
create policy "packages_anon_select" on public.pricing_packages
  for select to anon
  using (active = true);

create policy "packages_auth_select" on public.pricing_packages
  for select to authenticated
  using (active = true or private.is_staff_or_admin());

create policy "packages_admin_write" on public.pricing_packages
  for all to authenticated
  using (private.is_admin())
  with check (private.is_admin());

create policy "booths_staff_admin_all" on public.booths
  for all to authenticated
  using (private.is_staff_or_admin())
  with check (private.is_staff_or_admin());

create policy "orders_staff_admin_all" on public.orders
  for all to authenticated
  using (private.is_staff_or_admin())
  with check (private.is_staff_or_admin());

-- PHOTO SESSIONS & CAPTURES policies
create policy "sessions_anon_select_by_share" on public.photo_sessions
  for select to anon
  using (expires_at > now());

create policy "sessions_auth_select_owner_or_staff" on public.photo_sessions
  for select to authenticated
  using (expires_at > now() or user_id = (select auth.uid()) or private.is_staff_or_admin());

create policy "sessions_insert_active_user" on public.photo_sessions
  for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_active_user());

create policy "sessions_update_owner_or_admin" on public.photo_sessions
  for update to authenticated
  using (user_id = (select auth.uid()) or private.is_staff_or_admin())
  with check (user_id = (select auth.uid()) or private.is_staff_or_admin());

create policy "captures_owner_or_staff" on public.captured_photos
  for all to authenticated
  using (
    exists (
      select 1 from public.photo_sessions s
      where s.id = session_id and (s.user_id = (select auth.uid()) or private.is_staff_or_admin())
    )
  )
  with check (
    exists (
      select 1 from public.photo_sessions s
      where s.id = session_id and (s.user_id = (select auth.uid()) or private.is_staff_or_admin())
    )
  );

-- AI JOBS policies
create policy "ai_jobs_owner_or_admin" on public.ai_jobs
  for all to authenticated
  using (user_id = (select auth.uid()) or private.is_staff_or_admin())
  with check (user_id = (select auth.uid()) or private.is_staff_or_admin());

-- ============================================================================
-- 9. STORAGE BUCKETS & POLICIES (INSERT + SELECT + UPDATE for upsert)
-- ============================================================================
insert into storage.buckets (id, name, public)
values
  ('frames', 'frames', true),
  ('stickers', 'stickers', true),
  ('strips', 'strips', true),
  ('captures', 'captures', false)
on conflict (id) do nothing;

create policy "storage_public_read_frames_stickers_strips" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('frames', 'stickers', 'strips'));

create policy "storage_staff_upsert_frames_stickers" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('frames', 'stickers') and private.is_staff_or_admin());

create policy "storage_staff_update_frames_stickers" on storage.objects
  for update to authenticated
  using (bucket_id in ('frames', 'stickers') and private.is_staff_or_admin())
  with check (bucket_id in ('frames', 'stickers') and private.is_staff_or_admin());

create policy "storage_staff_delete_frames_stickers" on storage.objects
  for delete to authenticated
  using (bucket_id in ('frames', 'stickers') and private.is_staff_or_admin());

create policy "storage_auth_upload_strips_captures" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('strips', 'captures') and private.is_active_user());

create policy "storage_auth_update_strips_captures" on storage.objects
  for update to authenticated
  using (bucket_id in ('strips', 'captures') and owner = (select auth.uid()))
  with check (bucket_id in ('strips', 'captures') and owner = (select auth.uid()));

create policy "storage_auth_select_own_captures" on storage.objects
  for select to authenticated
  using (bucket_id = 'captures' and (owner = (select auth.uid()) or private.is_staff_or_admin()));
