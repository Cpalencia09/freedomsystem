begin;

create table public.trader_profiles (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 32),
  created_at timestamptz not null default now()
);

create table public.trader_operations (
  user_id uuid not null default auth.uid() references public.trader_profiles(user_id) on delete cascade,
  id text not null check (char_length(id) between 1 and 100),
  traded_on date not null,
  traded_at time not null,
  symbol text not null check (char_length(btrim(symbol)) between 1 and 50),
  side text not null check (side in ('long', 'short')),
  pnl numeric(20, 6) not null check (pnl <> 'NaN'::numeric),
  details jsonb not null default '{}' check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.trader_emotions (
  user_id uuid not null default auth.uid() references public.trader_profiles(user_id) on delete cascade,
  id text not null check (char_length(id) between 1 and 100),
  observed_at timestamptz not null default now(),
  emotion text not null check (emotion in (
    'calma','confianza','enfoque','euforia','ansiedad','miedo','frustracion','ira',
    'fomo','aburrimiento','cansancio','duda','estres','dispersion'
  )),
  intensity smallint not null check (intensity between 1 and 10),
  context text not null,
  triggers text[] not null default '{}',
  note text not null default '',
  primary key (user_id, id)
);

create table public.trader_daily_visits (
  user_id uuid not null default auth.uid() references public.trader_profiles(user_id) on delete cascade,
  visited_on date not null default ((now() at time zone 'America/Caracas')::date),
  primary key (user_id, visited_on)
);

create table public.trader_game_sessions (
  user_id uuid not null default auth.uid() references public.trader_profiles(user_id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  game text not null check (game in ('breath','bubbles','zen','flow','gems','tones','circuit','plan')),
  emotion text check (emotion in (
    'calma','confianza','enfoque','euforia','ansiedad','miedo','frustracion','ira',
    'fomo','aburrimiento','cansancio','duda','estres','dispersion'
  )),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (user_id, id)
);

create table public.trading_classes (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 80),
  opens_at timestamptz not null,
  closes_at timestamptz not null check (closes_at > opens_at),
  cancelled boolean not null default false
);

create table public.trader_attendance (
  user_id uuid not null references public.trader_profiles(user_id) on delete cascade,
  class_id uuid not null references public.trading_classes(id) on delete restrict,
  marked_at timestamptz not null default now(),
  primary key (user_id, class_id)
);

create index trader_attendance_class_idx on public.trader_attendance (class_id);
create index trader_operations_created_idx on public.trader_operations (user_id, created_at);
create index trader_emotions_observed_idx on public.trader_emotions (user_id, observed_at desc);
create index trader_game_sessions_completed_idx on public.trader_game_sessions (user_id, completed_at)
  where completed_at is not null;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'trader_profiles','trader_operations','trader_emotions','trader_daily_visits',
    'trader_game_sessions','trading_classes','trader_attendance'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    if table_name <> 'trading_classes' then
      execute format(
        'create policy read_own on public.%I for select to authenticated using (user_id = (select auth.uid()))',
        table_name
      );
    end if;
  end loop;
end $$;

create policy read_classes on public.trading_classes for select to authenticated using (true);
create policy insert_profile on public.trader_profiles for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy update_profile on public.trader_profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy write_operations on public.trader_operations for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy write_emotions on public.trader_emotions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy start_game on public.trader_game_sessions for insert to authenticated
  with check (user_id = (select auth.uid()));

grant insert (display_name), update (display_name) on public.trader_profiles to authenticated;
grant insert (id, traded_on, traded_at, symbol, side, pnl, details),
  update (traded_on, traded_at, symbol, side, pnl, details), delete on public.trader_operations to authenticated;
grant insert (id, observed_at, emotion, intensity, context, triggers, note),
  update (observed_at, emotion, intensity, context, triggers, note), delete on public.trader_emotions to authenticated;
grant insert (game, emotion) on public.trader_game_sessions to authenticated;

create function public.record_trader_visit()
returns date
language plpgsql
security definer
set search_path = ''
as $$
declare
  trader uuid := auth.uid();
  today date := (now() at time zone 'America/Caracas')::date;
begin
  if trader is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  insert into public.trader_daily_visits (user_id, visited_on)
  values (trader, today) on conflict do nothing;
  return today;
end;
$$;

create function public.finish_trader_game(session_id uuid)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with completed as (
    update public.trader_game_sessions
    set completed_at = statement_timestamp()
    where user_id = (select auth.uid()) and id = session_id
      and completed_at is null
      and started_at <= statement_timestamp() - interval '20 seconds'
    returning id
  )
  select exists (
    select 1 from completed
    union all
    select 1 from public.trader_game_sessions
    where user_id = (select auth.uid()) and id = session_id and completed_at is not null
  );
$$;

create function public.mark_trader_attendance(target_class uuid)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  trader uuid := auth.uid();
  mark timestamptz;
  class public.trading_classes;
  current_time_at_check timestamptz;
begin
  if trader is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  select marked_at into mark from public.trader_attendance where user_id = trader and class_id = target_class;
  if found then return mark; end if;
  select * into class from public.trading_classes where id = target_class for share;
  current_time_at_check := clock_timestamp();
  if not found or class.cancelled or current_time_at_check < class.opens_at or current_time_at_check >= class.closes_at then
    raise exception 'Attendance is closed';
  end if;
  insert into public.trader_attendance (user_id, class_id, marked_at)
  values (trader, target_class, current_time_at_check) on conflict do nothing;
  select marked_at into mark from public.trader_attendance where user_id = trader and class_id = target_class;
  return mark;
end;
$$;

revoke all on function public.record_trader_visit(), public.finish_trader_game(uuid),
  public.mark_trader_attendance(uuid) from public, anon, authenticated;
grant execute on function public.record_trader_visit(), public.finish_trader_game(uuid),
  public.mark_trader_attendance(uuid) to authenticated;

create view public.trader_progress with (security_invoker = true) as
with visits as (
  select user_id, visited_on,
    visited_on - row_number() over (partition by user_id order by visited_on)::integer as streak_start
  from public.trader_daily_visits
), streaks as (
  select user_id, count(*)::integer as days, max(visited_on) as last_day
  from visits group by user_id, streak_start
), entry_points as (
  select user_id, sum(days * 10) as visits, sum((days / 7) * 25) as consistency,
    max(days) filter (where last_day >= (now() at time zone 'America/Caracas')::date - 1) as streak
  from streaks group by user_id
), games as (
  select user_id, (completed_at at time zone 'America/Caracas')::date as day, game,
    max(case when emotion = any(case game
      when 'breath' then array['ansiedad','euforia','cansancio','confianza']
      when 'bubbles' then array['ira','frustracion']
      when 'zen' then array['calma','fomo','euforia']
      when 'flow' then array['aburrimiento','enfoque','frustracion']
      when 'gems' then array['miedo','duda','ansiedad']
      when 'tones' then array['ansiedad','estres','frustracion']
      when 'circuit' then array['ansiedad','dispersion','enfoque','estres','duda','cansancio']
      when 'plan' then array['ira','euforia','fomo','confianza','miedo','aburrimiento']
    end) then 20 else 15 end) as points
  from public.trader_game_sessions where completed_at is not null
  group by user_id, day, game
), daily_games as (
  select user_id, points, row_number() over (partition by user_id, day order by points desc, game) as position
  from games
), game_points as (
  select user_id, sum(points) as games from daily_games where position <= 3 group by user_id
), daily_operations as (
  select user_id, least(count(*), 3) * 5 as journal, case when bool_or(pnl > 0) then 5 else 0 end as positive
  from public.trader_operations group by user_id, (created_at at time zone 'America/Caracas')::date
), operation_points as (
  select user_id, sum(journal) as journal, sum(positive) as positive from daily_operations group by user_id
), breakdown as (
  select p.user_id, coalesce(e.streak, 0) as streak,
    coalesce(e.visits, 0) as visits, coalesce(e.consistency, 0) as consistency,
    coalesce(g.games, 0) as games, coalesce(o.journal, 0) as journal, coalesce(o.positive, 0) as positive
  from public.trader_profiles p
  left join entry_points e using (user_id)
  left join game_points g using (user_id)
  left join operation_points o using (user_id)
), scores as (
  select *, visits + consistency + games + journal + positive as score from breakdown
)
select *, case
  when score >= 2400 then 'Maestro'
  when score >= 1450 then 'Diamante'
  when score >= 800 then 'Platino'
  when score >= 400 then 'Oro'
  when score >= 150 then 'Plata'
  else 'Bronce'
end as rank
from scores;

revoke all on public.trader_progress from public, anon, authenticated;
grant select on public.trader_progress to authenticated;

commit;
