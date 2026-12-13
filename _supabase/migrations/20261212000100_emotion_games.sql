begin;

alter table public.trader_game_sessions
  drop constraint trader_game_sessions_game_check,
  add constraint trader_game_sessions_game_check check (game in (
    'breath', 'bubbles', 'zen', 'flow', 'gems', 'tones', 'circuit', 'plan',
    'ancla', 'constelacion', 'eco', 'equilibrio', 'espejo', 'observatorio', 'soltar', 'faro', 'cauce', 'ventanas'
  ));

create or replace view public.trader_progress with (security_invoker = true) as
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
      when 'ancla' then array['ansiedad','estres','miedo']
      when 'constelacion' then array['dispersion','ansiedad','enfoque']
      when 'eco' then array['dispersion','enfoque','aburrimiento']
      when 'equilibrio' then array['frustracion','ira','duda']
      when 'espejo' then array['calma','enfoque','cansancio']
      when 'observatorio' then array['aburrimiento','dispersion','cansancio']
      when 'soltar' then array['ira','frustracion','fomo','euforia','miedo']
      when 'faro' then array['fomo','euforia','ansiedad']
      when 'cauce' then array['estres','frustracion','calma']
      when 'ventanas' then array['duda','calma','enfoque','confianza']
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

commit;
