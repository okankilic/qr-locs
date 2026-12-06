-- PalatePass accounts: one row of synced app state per user.
-- Run in the Supabase SQL editor (or `supabase db push`).

create table if not exists public.user_data (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  profile      jsonb,
  venues       jsonb not null default '[]'::jsonb,
  visit_logs   jsonb not null default '[]'::jsonb,
  current_hood jsonb,
  updated_at   timestamptz not null default now()
);

alter table public.user_data enable row level security;

create policy "user_data_select_own" on public.user_data
  for select using (auth.uid() = user_id);

create policy "user_data_insert_own" on public.user_data
  for insert with check (auth.uid() = user_id);

create policy "user_data_update_own" on public.user_data
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "user_data_delete_own" on public.user_data
  for delete using (auth.uid() = user_id);

create or replace function public.touch_user_data_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists user_data_touch_updated_at on public.user_data;
create trigger user_data_touch_updated_at
  before update on public.user_data
  for each row execute function public.touch_user_data_updated_at();
