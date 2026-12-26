-- RoktoSheba database schema (Supabase / PostgreSQL)
-- Run once in Supabase SQL Editor.

create extension if not exists pgcrypto;

-- ============ TABLES ============
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'admin',
  created_at timestamptz not null default now()
);

create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mobile text not null,
  age int,
  gender text,
  address text,
  area text,
  created_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text unique not null,
  patient_name text not null,
  mobile text not null,
  age int,
  gender text,
  address text not null,
  area text,
  test_names text not null,
  preferred_date date,
  preferred_time text,
  special_instructions text,
  prescription_path text,
  status text not null default 'Pending'
    check (status in ('Pending','Confirmed','Assigned','Collected','Completed','Cancelled')),
  assigned_technologist text,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.booking_tests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings(id) on delete cascade,
  test_name text not null
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  sort_order int default 0,
  is_active boolean default true
);

create table if not exists public.test_catalog (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  name text not null,
  description text,
  sample_type text,
  preparation text,
  fasting_required boolean default false,
  is_active boolean default true
);

create table if not exists public.pricing (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  amount numeric,
  note text,
  is_public boolean default false
);

create table if not exists public.technologists (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mobile text,
  is_active boolean default true
);

create table if not exists public.booking_status_history (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid references public.bookings(id) on delete cascade,
  status text not null,
  note text,
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  patient_name text,
  rating int check (rating between 1 and 5),
  comment text,
  is_approved boolean default false,
  created_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  key text primary key,
  value text
);

create index if not exists bookings_mobile_idx on public.bookings (mobile);
create index if not exists bookings_status_idx on public.bookings (status);
create index if not exists bookings_created_idx on public.bookings (created_at desc);

-- updated_at trigger
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists bookings_updated on public.bookings;
create trigger bookings_updated before update on public.bookings
  for each row execute function public.set_updated_at();

-- ============ ROW LEVEL SECURITY ============
alter table public.profiles enable row level security;
alter table public.patients enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_tests enable row level security;
alter table public.services enable row level security;
alter table public.test_catalog enable row level security;
alter table public.pricing enable row level security;
alter table public.technologists enable row level security;
alter table public.booking_status_history enable row level security;
alter table public.reviews enable row level security;
alter table public.site_settings enable row level security;

-- helper: is the signed-in user an admin?
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin');
$$;

-- profiles: admin sees own profile
drop policy if exists "profiles self" on public.profiles;
create policy "profiles self" on public.profiles
  for select using (id = auth.uid());

-- bookings: anyone may CREATE a booking (website form), nobody public may read/update/delete
drop policy if exists "bookings public insert" on public.bookings;
create policy "bookings public insert" on public.bookings
  for insert to anon, authenticated with check (true);

drop policy if exists "bookings admin all" on public.bookings;
create policy "bookings admin all" on public.bookings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- patients / booking_tests / history / technologists: admin only
drop policy if exists "patients admin" on public.patients;
create policy "patients admin" on public.patients
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "booking_tests admin" on public.booking_tests;
create policy "booking_tests admin" on public.booking_tests
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "history admin" on public.booking_status_history;
create policy "history admin" on public.booking_status_history
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "technologists admin" on public.technologists;
create policy "technologists admin" on public.technologists
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- public read: services, test catalog, approved reviews, site settings, public pricing
drop policy if exists "services public read" on public.services;
create policy "services public read" on public.services for select using (is_active);
drop policy if exists "services admin" on public.services;
create policy "services admin" on public.services
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "tests public read" on public.test_catalog;
create policy "tests public read" on public.test_catalog for select using (is_active);
drop policy if exists "tests admin" on public.test_catalog;
create policy "tests admin" on public.test_catalog
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "reviews public read" on public.reviews;
create policy "reviews public read" on public.reviews for select using (is_approved);
drop policy if exists "reviews admin" on public.reviews;
create policy "reviews admin" on public.reviews
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "settings public read" on public.site_settings;
create policy "settings public read" on public.site_settings for select using (true);
drop policy if exists "settings admin" on public.site_settings;
create policy "settings admin" on public.site_settings
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists "pricing public read" on public.pricing;
create policy "pricing public read" on public.pricing for select using (is_public);
drop policy if exists "pricing admin" on public.pricing;
create policy "pricing admin" on public.pricing
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ============ TRACKING RPC (safe: code + mobile must match, returns status only) ============
create or replace function public.track_booking(p_code text, p_mobile text)
returns table (booking_code text, status text, preferred_date date, preferred_time text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select b.booking_code, b.status, b.preferred_date, b.preferred_time, b.created_at
  from public.bookings b
  where upper(b.booking_code) = upper(trim(p_code))
    and regexp_replace(b.mobile, '\D', '', 'g') = regexp_replace(p_mobile, '\D', '', 'g')
  limit 1;
$$;
revoke all on function public.track_booking(text, text) from public;
grant execute on function public.track_booking(text, text) to anon, authenticated;

-- ============ SEED: site settings ============
insert into public.site_settings (key, value) values
  ('phone', '01687818128'),
  ('whatsapp', '8801687818128'),
  ('email', 'roktosheba.bd@gmail.com'),
  ('address', 'Shibbari Mor, Gazipur Sadar, Gazipur'),
  ('hours', '07:00-21:00')
on conflict (key) do nothing;
