begin;

create table public.trader_daily_presence (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  prompted_at timestamptz not null default now(),
  marked_at timestamptz,
  primary key (user_id, day)
);
alter table public.trader_daily_presence enable row level security;
revoke all on public.trader_daily_presence from public, anon, authenticated;
grant select on public.trader_daily_presence to authenticated;
create policy read_own on public.trader_daily_presence for select to authenticated
  using (user_id = (select auth.uid()));

create function public.daily_presence(action text default 'status')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  trader uuid := auth.uid();
  today date := (statement_timestamp() at time zone 'America/Caracas')::date;
  claimed boolean := false;
  result jsonb;
begin
  if trader is null then raise exception 'Sign-in required' using errcode = '42501'; end if;
  if action = 'claim' then
    insert into public.trader_daily_presence (user_id, day)
    values (trader, today) on conflict do nothing;
    claimed := found;
  elsif action = 'mark' then
    insert into public.trader_daily_presence (user_id, day, marked_at)
    values (trader, today, now()) on conflict (user_id, day) do update
    set marked_at = excluded.marked_at where trader_daily_presence.marked_at is null;
  elsif action is distinct from 'status' then
    raise exception 'Unknown attendance action' using errcode = '22023';
  end if;

  with marked as (
    select day, day - row_number() over (order by day)::integer as group_day
    from public.trader_daily_presence
    where user_id = trader and marked_at is not null and day <= today
  ), streaks as (
    select count(*)::integer as days, max(day) as last_day from marked group by group_day
  )
  select jsonb_build_object(
    'today', today,
    'claimed', claimed,
    'marked', exists (select 1 from marked where day = today),
    'recent', coalesce((select jsonb_agg(day order by day) from marked where day >= today - 6), '[]'::jsonb),
    'total', coalesce(sum(days), 0),
    'streak', coalesce(max(days) filter (where last_day >= today - 1), 0),
    'best', coalesce(max(days), 0),
    'points', coalesce(sum(days * 10 + (days / 7) * 25), 0)
  ) into result from streaks;
  return result;
end;
$$;
revoke all on function public.daily_presence(text) from public, anon, authenticated;
grant execute on function public.daily_presence(text) to authenticated;

commit;
