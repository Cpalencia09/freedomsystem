begin;

grant insert (user_id) on public.trader_game_sessions to authenticated;

create function public.activate_trader_rank(owner_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  name text := coalesce(nullif(btrim(auth.jwt()->'user_metadata'->>'display_name'), ''), 'Trader');
begin
  if auth.uid() is null or auth.uid() is distinct from owner_id then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  insert into public.trader_profiles(user_id, display_name) values (owner_id, left(name,32))
  on conflict (user_id) do nothing;
  perform public.record_trader_visit();
end;
$$;

create function public.sync_rank_operation(owner_id uuid, operation_id text, operation jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or auth.uid() is distinct from owner_id then
    raise exception 'Sign-in required' using errcode = '42501';
  end if;
  if operation is null then
    delete from public.trader_operations where user_id = owner_id and id = operation_id;
    return;
  end if;
  insert into public.trader_operations(user_id,id,traded_on,traded_at,symbol,side,pnl)
  values (
    owner_id, operation_id, (operation->>'date')::date, coalesce(nullif(operation->>'time',''),'00:00')::time,
    left(operation->>'symbol',50), operation->>'side', (operation->>'pnl')::numeric
  )
  on conflict (user_id,id) do update set traded_on = excluded.traded_on, traded_at = excluded.traded_at,
    symbol = excluded.symbol, side = excluded.side, pnl = excluded.pnl;
end;
$$;

revoke all on function public.activate_trader_rank(uuid), public.sync_rank_operation(uuid,text,jsonb)
from public, anon, authenticated;
grant execute on function public.activate_trader_rank(uuid), public.sync_rank_operation(uuid,text,jsonb)
to authenticated;

commit;
