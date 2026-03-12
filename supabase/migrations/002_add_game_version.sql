alter table public.games
  add column if not exists version bigint not null default 0;

create index if not exists idx_games_room_status on public.games (room_id, status);

create unique index if not exists idx_games_one_active_per_room
  on public.games (room_id)
  where status = 'in_progress';
