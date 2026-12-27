-- RoktoSheba — Patient Choice Hospital System migration (Supabase / PostgreSQL)
-- Run once in Supabase SQL Editor (project: roktosheba).
-- Safe / idempotent: creates a new table, adds nullable columns to bookings,
-- seeds the 10 patient-choice institutions. Existing booking data is untouched.
--
-- IMPORTANT: Patient Choice != Official Partner. Listing an institution here
-- only means a patient may choose it; it does NOT claim any partnership.
-- Every seeded institution starts as 'pending' verification. An admin must
-- confirm sample-acceptance arrangements before marking one 'verified'.

create extension if not exists pgcrypto;

-- ============ HOSPITALS TABLE ============
create table if not exists public.hospitals (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  phone text,
  address text,
  maps_url text,
  verification_status text not null default 'pending'
    check (verification_status in ('verified', 'pending', 'not_available')),
  is_active boolean not null default true,
  display_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists hospitals_active_order_idx
  on public.hospitals (is_active, display_order, name);

-- updated_at trigger (function already exists from the base schema;
-- re-created here so this migration also works on its own)
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists hospitals_updated on public.hospitals;
create trigger hospitals_updated before update on public.hospitals
  for each row execute function public.set_updated_at();

-- ============ BOOKINGS: hospital selection columns ============
-- All nullable / defaulted so old bookings and the old form keep working.
alter table public.bookings
  add column if not exists selected_hospital_id uuid
    references public.hospitals(id) on delete set null,
  add column if not exists selected_hospital_name text,
  add column if not exists hospital_selection_type text
    check (hospital_selection_type in ('listed', 'other', 'need_help')),
  add column if not exists custom_hospital_name text,
  add column if not exists hospital_verification_status text
    check (hospital_verification_status in ('verified', 'pending', 'not_available')),
  add column if not exists admin_confirmation boolean not null default false;

create index if not exists bookings_hospital_idx
  on public.bookings (selected_hospital_id);

comment on table public.hospitals is
  'Patient-choice institutions. Listing does not imply an official partnership; see verification_status.';
comment on column public.bookings.admin_confirmation is
  'Admin has confirmed sample-acceptance for the chosen institution. Required before finalizing pending/not_available/other/need_help selections.';

-- ============ SEED: 10 patient-choice institutions (all pending) ============
-- Phone / address / maps_url are intentionally left empty for the admin to fill.
-- ON CONFLICT DO NOTHING: re-running never overwrites admin edits.
insert into public.hospitals (name, verification_status, is_active, display_order) values
  ('M.A. Akbar Hospital', 'pending', true, 1),
  ('Popular Diagnostic Centre', 'pending', true, 2),
  ('Green Hospital & Diagnostic Lab', 'pending', true, 3),
  ('Sigma Diagnostic Lab', 'pending', true, 4),
  ('Radium Diagnostic Center', 'pending', true, 5),
  ('Arian Diagnostic Center & Hospital', 'pending', true, 6),
  ('New Hope City Hospital & Diagnostic Center', 'pending', true, 7),
  ('Novera Specialized Hospital', 'pending', true, 8),
  ('Gazipur Clinic & Diagnostic Lab', 'pending', true, 9),
  ('Romiza Hospital & Diagnostic Centre', 'pending', true, 10)
on conflict (name) do nothing;

-- ============ ROW LEVEL SECURITY ============
alter table public.hospitals enable row level security;

-- Base table: admin only (insert / update / delete / full read incl. phone,
-- address, maps_url). Nobody else may read the base table directly.
drop policy if exists "hospitals admin all" on public.hospitals;
create policy "hospitals admin all" on public.hospitals
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.hospitals from public, anon;
grant select, insert, update, delete on public.hospitals to authenticated;

-- Public view: ONLY id, name, verification_status, display_order of ACTIVE
-- institutions. Phone / address / maps_url are never exposed publicly.
-- The view runs with the owner's rights (security_invoker off) and filters
-- is_active itself, so anon can read the safe columns without any direct
-- access to the base table.
create or replace view public.hospitals_public
  with (security_invoker = false) as
  select id, name, verification_status, display_order
  from public.hospitals
  where is_active;

revoke all on public.hospitals_public from public;
grant select on public.hospitals_public to anon, authenticated;

-- ============ BOOKINGS GRANTS (re-asserted; policies unchanged) ============
-- anon/authenticated may INSERT a booking (website form); reading/updating
-- stays admin-only through the existing RLS policies.
grant usage on schema public to anon, authenticated;
grant insert on public.bookings to anon, authenticated;
grant select, insert, update, delete on public.bookings to authenticated;
