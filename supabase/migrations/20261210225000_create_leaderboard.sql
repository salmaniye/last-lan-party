begin;

create table public.leaderboard (
  id uuid primary key default gen_random_uuid(),
  nickname text not null check (nickname ~ '^[A-Za-z0-9_-]{1,20}$'),
  score integer not null check (score between 0 and 100),
  created_at timestamptz not null default now()
);

create index leaderboard_rank_idx on public.leaderboard (score desc, created_at asc, id asc);

alter table public.leaderboard enable row level security;
revoke all on table public.leaderboard from public, anon, authenticated;
grant select on table public.leaderboard to anon, authenticated;
grant insert (nickname, score) on table public.leaderboard to anon, authenticated;

create policy leaderboard_public_read on public.leaderboard
  for select to anon, authenticated using (true);
create policy leaderboard_submit on public.leaderboard
  for insert to anon, authenticated with check (true);

commit;
