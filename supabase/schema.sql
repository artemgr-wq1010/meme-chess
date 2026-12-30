-- ============================================================================
-- Мемные шахматы — Online Multiplayer Schema (Supabase / PostgreSQL)
-- Запустите этот скрипт целиком в Supabase SQL Editor.
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Таблица profiles
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key,
  username text not null check (char_length(btrim(username)) between 2 and 16),
  avatar_color text not null default '#3b82f6',
  avatar_url text,
  rating int not null default 1000,
  best_rating int not null default 1000,
  wins int not null default 0,
  losses int not null default 0,
  draws int not null default 0,
  games_played int not null default 0,
  brilliant_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Таблица games
-- ----------------------------------------------------------------------------
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  room_code text unique,
  status text not null check (status in ('waiting', 'draft', 'playing', 'finished', 'abandoned')),
  is_rated boolean not null default false,
  time_control text not null check (time_control in ('1+0', '3+2', '5+0', 'unlimited')),
  energy_mode text not null check (energy_mode in ('tactics', 'chaos')),
  deck_mode text not null check (deck_mode in ('custom', 'draft')),
  white_id uuid references public.profiles(id) on delete set null,
  black_id uuid references public.profiles(id) on delete set null,
  white_deck jsonb,
  black_deck jsonb,
  draft_state jsonb,
  game_state jsonb,
  last_event jsonb,
  white_time_ms int,
  black_time_ms int,
  last_move_at timestamptz,
  move_count int not null default 0,
  winner text check (winner in ('white', 'black', 'draw') or winner is null),
  finish_reason text,
  white_elo_delta int not null default 0,
  black_elo_delta int not null default 0,
  rematch_white boolean not null default false,
  rematch_black boolean not null default false,
  next_game_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists idx_games_status on public.games (status);
create index if not exists idx_games_white_id on public.games (white_id);
create index if not exists idx_games_black_id on public.games (black_id);
create index if not exists idx_games_created_at on public.games (created_at desc);

-- ----------------------------------------------------------------------------
-- 3. Таблица matchmaking_queue
-- ----------------------------------------------------------------------------
create table if not exists public.matchmaking_queue (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null unique references public.profiles(id) on delete cascade,
  rating int not null default 1000,
  time_control text not null check (time_control in ('1+0', '3+2', '5+0', 'unlimited')),
  energy_mode text not null check (energy_mode in ('tactics', 'chaos')),
  deck_mode text not null check (deck_mode in ('custom', 'draft')),
  deck jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_matchmaking_lookup
  on public.matchmaking_queue (time_control, energy_mode, deck_mode, rating, created_at);

-- ----------------------------------------------------------------------------
-- 4. Вспомогательные функции
-- ----------------------------------------------------------------------------
create or replace function public.generate_room_code()
returns text
language plpgsql
as $$
declare
  -- 32 символа без путаницы 0/O/1/I
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
  i int;
  attempts int := 0;
begin
  loop
    attempts := attempts + 1;
    candidate := '';
    for i in 1..4 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;

    exit when not exists (select 1 from public.games where room_code = candidate);
    if attempts > 100 then
      raise exception 'Не удалось сгенерировать уникальный код комнаты';
    end if;
  end loop;

  return candidate;
end;
$$;

create or replace function public.time_control_to_initial_ms(p_time_control text)
returns int
language sql
immutable
as $$
  select case p_time_control
    when '1+0' then 60000
    when '3+2' then 180000
    when '5+0' then 300000
    else null
  end;
$$;

-- ----------------------------------------------------------------------------
-- 5. RPC: find_or_join_match (атомарный матчмейкинг с FOR UPDATE SKIP LOCKED)
-- ----------------------------------------------------------------------------
create or replace function public.find_or_join_match(
  p_player_id uuid,
  p_time_control text,
  p_energy_mode text,
  p_deck_mode text,
  p_deck jsonb,
  p_rating int
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_opponent record;
  v_game_id uuid;
  v_room_code text;
  v_initial_ms int;
  v_status text;
  v_player_is_white boolean;
  v_white_id uuid;
  v_black_id uuid;
  v_white_deck jsonb;
  v_black_deck jsonb;
begin
  -- Удаляем зависшие записи старше 90 секунд и предыдущую запись этого же игрока
  delete from public.matchmaking_queue
  where created_at < now() - interval '90 seconds'
     or player_id = p_player_id;

  -- Ищем ближайшего по рейтингу ожидающего соперника с блокировкой строки
  select *
  into v_opponent
  from public.matchmaking_queue
  where player_id <> p_player_id
    and time_control = p_time_control
    and energy_mode = p_energy_mode
    and deck_mode = p_deck_mode
  order by abs(rating - coalesce(p_rating, 1000)) asc, created_at asc
  limit 1
  for update skip locked;

  if found then
    delete from public.matchmaking_queue where id = v_opponent.id;

    v_player_is_white := random() < 0.5;
    if v_player_is_white then
      v_white_id := p_player_id;
      v_black_id := v_opponent.player_id;
      v_white_deck := p_deck;
      v_black_deck := v_opponent.deck;
    else
      v_white_id := v_opponent.player_id;
      v_black_id := p_player_id;
      v_white_deck := v_opponent.deck;
      v_black_deck := p_deck;
    end if;

    v_status := case when p_deck_mode = 'draft' then 'draft' else 'playing' end;
    v_initial_ms := public.time_control_to_initial_ms(p_time_control);
    v_room_code := public.generate_room_code();

    insert into public.games (
      room_code,
      status,
      is_rated,
      time_control,
      energy_mode,
      deck_mode,
      white_id,
      black_id,
      white_deck,
      black_deck,
      white_time_ms,
      black_time_ms,
      move_count
    ) values (
      v_room_code,
      v_status,
      true,
      p_time_control,
      p_energy_mode,
      p_deck_mode,
      v_white_id,
      v_black_id,
      v_white_deck,
      v_black_deck,
      v_initial_ms,
      v_initial_ms,
      0
    )
    returning id into v_game_id;

    return v_game_id;
  end if;

  -- Соперник пока не найден: ставим игрока в очередь
  insert into public.matchmaking_queue (
    player_id,
    rating,
    time_control,
    energy_mode,
    deck_mode,
    deck,
    created_at
  ) values (
    p_player_id,
    coalesce(p_rating, 1000),
    p_time_control,
    p_energy_mode,
    p_deck_mode,
    p_deck,
    now()
  );

  return null;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. RPC: join_room_by_code (подключение к приватной комнате по 4-значному коду)
-- ----------------------------------------------------------------------------
create or replace function public.join_room_by_code(
  p_code text,
  p_player_id uuid,
  p_deck jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game record;
  v_next_status text;
  v_clean_code text;
begin
  v_clean_code := upper(btrim(coalesce(p_code, '')));
  if char_length(v_clean_code) <> 4 then
    raise exception 'Код комнаты должен состоять из 4 символов';
  end if;

  select *
  into v_game
  from public.games
  where upper(room_code) = v_clean_code
  limit 1
  for update;

  if not found then
    raise exception 'Комната с кодом % не найдена', v_clean_code;
  end if;

  if v_game.status <> 'waiting' or v_game.black_id is not null then
    raise exception 'Комната % уже занята или завершена', v_clean_code;
  end if;

  if v_game.white_id = p_player_id then
    raise exception 'Нельзя подключиться к собственной комнате';
  end if;

  v_next_status := case when v_game.deck_mode = 'draft' then 'draft' else 'playing' end;

  update public.games
  set black_id = p_player_id,
      black_deck = p_deck,
      status = v_next_status,
      updated_at = now()
  where id = v_game.id;

  return v_game.id;
end;
$$;

-- ----------------------------------------------------------------------------
-- 7. RPC: finish_online_game (идемпотентное завершение + расчёт Elo K=32)
-- ----------------------------------------------------------------------------
create or replace function public.finish_online_game(
  p_game_id uuid,
  p_winner text,
  p_reason text,
  p_white_brilliants int default 0,
  p_black_brilliants int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_game record;
  v_white record;
  v_black record;
  v_expected_white numeric;
  v_score_white numeric;
  v_score_black numeric;
  v_white_delta int := 0;
  v_black_delta int := 0;
  v_new_white_rating int;
  v_new_black_rating int;
  v_first_id uuid;
  v_second_id uuid;
begin
  if p_winner not in ('white', 'black', 'draw') then
    raise exception 'Некорректный результат партии: %', p_winner;
  end if;

  select *
  into v_game
  from public.games
  where id = p_game_id
  for update;

  if not found then
    raise exception 'Партия не найдена';
  end if;

  -- Идемпотентность: повторный вызов не пересчитывает рейтинг
  if v_game.status = 'finished' then
    return jsonb_build_object(
      'already_finished', true,
      'game_id', v_game.id,
      'winner', v_game.winner,
      'finish_reason', v_game.finish_reason,
      'white_elo_delta', v_game.white_elo_delta,
      'black_elo_delta', v_game.black_elo_delta
    );
  end if;

  if v_game.is_rated and v_game.white_id is not null and v_game.black_id is not null then
    -- Детерминированный порядок блокировки профилей для защиты от deadlock
    v_first_id := least(v_game.white_id, v_game.black_id);
    v_second_id := greatest(v_game.white_id, v_game.black_id);

    perform 1 from public.profiles where id = v_first_id for update;
    if v_second_id <> v_first_id then
      perform 1 from public.profiles where id = v_second_id for update;
    end if;

    select * into v_white from public.profiles where id = v_game.white_id;
    select * into v_black from public.profiles where id = v_game.black_id;

    if v_white.id is not null and v_black.id is not null then
      v_expected_white := 1.0 / (1.0 + power(10.0, (v_black.rating - v_white.rating) / 400.0));
      v_score_white := case p_winner when 'white' then 1.0 when 'draw' then 0.5 else 0.0 end;
      v_score_black := 1.0 - v_score_white;

      v_white_delta := round(32.0 * (v_score_white - v_expected_white))::int;
      v_black_delta := round(32.0 * (v_score_black - (1.0 - v_expected_white)))::int;

      v_new_white_rating := greatest(100, v_white.rating + v_white_delta);
      v_new_black_rating := greatest(100, v_black.rating + v_black_delta);
      v_white_delta := v_new_white_rating - v_white.rating;
      v_black_delta := v_new_black_rating - v_black.rating;

      update public.profiles
      set rating = v_new_white_rating,
          best_rating = greatest(best_rating, v_new_white_rating),
          wins = wins + case when p_winner = 'white' then 1 else 0 end,
          losses = losses + case when p_winner = 'black' then 1 else 0 end,
          draws = draws + case when p_winner = 'draw' then 1 else 0 end,
          games_played = games_played + 1,
          brilliant_count = brilliant_count + greatest(0, coalesce(p_white_brilliants, 0)),
          updated_at = now()
      where id = v_white.id;

      update public.profiles
      set rating = v_new_black_rating,
          best_rating = greatest(best_rating, v_new_black_rating),
          wins = wins + case when p_winner = 'black' then 1 else 0 end,
          losses = losses + case when p_winner = 'white' then 1 else 0 end,
          draws = draws + case when p_winner = 'draw' then 1 else 0 end,
          games_played = games_played + 1,
          brilliant_count = brilliant_count + greatest(0, coalesce(p_black_brilliants, 0)),
          updated_at = now()
      where id = v_black.id;
    end if;
  end if;

  update public.games
  set status = 'finished',
      winner = p_winner,
      finish_reason = p_reason,
      white_elo_delta = v_white_delta,
      black_elo_delta = v_black_delta,
      finished_at = now(),
      updated_at = now()
  where id = v_game.id;

  return jsonb_build_object(
    'already_finished', false,
    'game_id', v_game.id,
    'winner', p_winner,
    'finish_reason', p_reason,
    'white_elo_delta', v_white_delta,
    'black_elo_delta', v_black_delta
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. Realtime для таблицы games
-- ----------------------------------------------------------------------------
alter table public.games replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'games'
  ) then
    alter publication supabase_realtime add table public.games;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 9. Базовые RLS-политики (MVP-конфигурация)
-- ВНИМАНИЕ: Это упрощённая MVP-конфигурация без Supabase Auth — анонимный
-- клиент с anon key может читать и обновлять профили, очередь и партии.
-- Перед публичным продакшеном рекомендуется перейти на анонимную или OAuth
-- аутентификацию Supabase Auth и проверять auth.uid().
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.matchmaking_queue enable row level security;

drop policy if exists "mvp_profiles_all" on public.profiles;
create policy "mvp_profiles_all"
  on public.profiles
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "mvp_games_all" on public.games;
create policy "mvp_games_all"
  on public.games
  for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "mvp_queue_all" on public.matchmaking_queue;
create policy "mvp_queue_all"
  on public.matchmaking_queue
  for all
  to anon, authenticated
  using (true)
  with check (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to anon, authenticated;
grant select, insert, update, delete on public.games to anon, authenticated;
grant select, insert, update, delete on public.matchmaking_queue to anon, authenticated;
grant execute on function public.generate_room_code() to anon, authenticated;
grant execute on function public.time_control_to_initial_ms(text) to anon, authenticated;
grant execute on function public.find_or_join_match(uuid, text, text, text, jsonb, int) to anon, authenticated;
grant execute on function public.join_room_by_code(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.finish_online_game(uuid, text, text, int, int) to anon, authenticated;
