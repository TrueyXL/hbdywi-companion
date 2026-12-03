-- HBDYWI Digital Companion: one private JSON document per reader per volume.
create table if not exists public.companion_state (
  user_id uuid not null references auth.users(id) on delete cascade,
  volume text not null default 'v1',
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, volume)
);
alter table public.companion_state enable row level security;
create policy "own rows only" on public.companion_state
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- lets a reader delete their own login (called from Account > Delete my entries)
create or replace function public.delete_my_account() returns void
language sql security definer set search_path = public as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_my_account() from public;
grant execute on function public.delete_my_account() to authenticated;
