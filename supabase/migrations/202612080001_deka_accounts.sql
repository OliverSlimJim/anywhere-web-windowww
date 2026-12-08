-- DEKA OS username-only accounts and per-account cloud saves.
-- Run this in the Supabase SQL Editor after creating a Supabase project.
create table if not exists public.deka_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  username_key text not null unique,
  saved_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint deka_username_format check (username_key ~ '^[a-z0-9._-]{3,24}$')
);

alter table public.deka_profiles enable row level security;

drop policy if exists "Users can read their own DEKA profile" on public.deka_profiles;
create policy "Users can read their own DEKA profile"
  on public.deka_profiles for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own DEKA profile" on public.deka_profiles;
create policy "Users can create their own DEKA profile"
  on public.deka_profiles for insert to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own DEKA profile" on public.deka_profiles;
create policy "Users can update their own DEKA profile"
  on public.deka_profiles for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

revoke all on public.deka_profiles from anon;
grant select, insert, update on public.deka_profiles to authenticated;
