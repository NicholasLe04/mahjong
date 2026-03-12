-- Rooms table
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'finished')),
  host_player_id uuid,
  settings jsonb not null default '{"minFaan": 3}'::jsonb,
  created_at timestamptz not null default now()
);

create index idx_rooms_code on public.rooms (code);
create index idx_rooms_status on public.rooms (status);

-- Players table
create table public.players (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  room_id uuid not null references public.rooms (id) on delete cascade,
  display_name text not null,
  seat_position int check (seat_position >= 0 and seat_position <= 3),
  is_connected boolean not null default true,
  joined_at timestamptz not null default now(),
  unique (room_id, seat_position),
  unique (room_id, user_id)
);

create index idx_players_room on public.players (room_id);
create index idx_players_user on public.players (user_id);

-- Add FK from rooms.host_player_id -> players.id after players table exists
alter table public.rooms
  add constraint fk_rooms_host foreign key (host_player_id) references public.players (id);

-- Games table
create table public.games (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  current_turn_seat int not null default 0,
  round_wind text not null default 'east',
  round_number int not null default 1,
  status text not null default 'in_progress' check (status in ('in_progress', 'finished')),
  winner_id uuid references public.players (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_games_room on public.games (room_id);
create index idx_games_status on public.games (status);

-- RLS Policies
alter table public.rooms enable row level security;
alter table public.players enable row level security;
alter table public.games enable row level security;

-- Rooms: anyone can read rooms (needed for joining)
create policy "rooms_select" on public.rooms for select using (true);

-- Players: users can read players in their room
create policy "players_select" on public.players for select using (true);

-- Players: users can update their own connection status
create policy "players_update_own" on public.players for update
  using (user_id = auth.uid());

-- Games: only readable via service role (state contains hidden info)
-- No select policy for anon = denied by default

-- Auto-update updated_at on games
create or replace function public.update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger games_updated_at
  before update on public.games
  for each row execute function public.update_updated_at();

-- Cleanup old rooms (can be called by a cron or edge function)
create or replace function public.cleanup_old_rooms()
returns void as $$
begin
  delete from public.rooms
  where status = 'waiting' and created_at < now() - interval '24 hours';

  update public.rooms set status = 'finished'
  where status = 'playing' and created_at < now() - interval '12 hours';
end;
$$ language plpgsql security definer;
