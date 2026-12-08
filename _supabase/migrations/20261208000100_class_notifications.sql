begin;

create table public.class_schedulers (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.class_schedulers enable row level security;
revoke all on public.class_schedulers from public, anon, authenticated;
grant select on public.class_schedulers to authenticated, service_role;
create policy read_own on public.class_schedulers for select to authenticated
  using (user_id = (select auth.uid()));

create table public.class_push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  keys jsonb not null
);
create index class_push_user_idx on public.class_push_subscriptions (user_id);
alter table public.class_push_subscriptions enable row level security;
revoke all on public.class_push_subscriptions from public, anon, authenticated;
grant select, insert, update, delete on public.class_push_subscriptions to service_role;

create table public.class_push_config (
  id integer primary key check (id = 1),
  vapid jsonb not null
);
alter table public.class_push_config enable row level security;
revoke all on public.class_push_config from public, anon, authenticated;
grant select, insert on public.class_push_config to service_role;

grant select, insert on public.trading_classes to service_role;
commit;
