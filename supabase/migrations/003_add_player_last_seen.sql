alter table public.players
  add column if not exists last_seen_at timestamptz not null default now();

update public.players
set last_seen_at = coalesce(last_seen_at, joined_at, now());

create index if not exists idx_players_last_seen on public.players (last_seen_at);
