-- Journal entries table, scoped to each user by Row Level Security.
-- Run this in the Supabase SQL Editor (Dashboard → SQL Editor → New query).

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default 'Untitled observation',
  body text not null default '',
  tags text[] not null default '{}',
  location text,
  observing_time timestamptz,
  created_at timestamptz not null default now()
);

alter table public.journal_entries enable row level security;

drop policy if exists "Users can read their own entries" on public.journal_entries;
create policy "Users can read their own entries"
  on public.journal_entries for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert their own entries" on public.journal_entries;
create policy "Users can insert their own entries"
  on public.journal_entries for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own entries" on public.journal_entries;
create policy "Users can update their own entries"
  on public.journal_entries for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete their own entries" on public.journal_entries;
create policy "Users can delete their own entries"
  on public.journal_entries for delete
  using (auth.uid() = user_id);
