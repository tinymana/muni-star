-- Save the muni: one pot that everybody who plays pays into. What it has paid for shows up on every course, for everybody.
-- Run it after town.sql. A gift is dollars from the game (never real money) plus two for every repair, and nobody can put in more than 3,000 a day.
create table if not exists muni.fund (
  one boolean primary key default true check (one),
  total bigint not null default 0
);
insert into muni.fund default values on conflict do nothing;
create table if not exists muni.gifts (
  player uuid not null references muni.players on delete cascade,
  day date not null default current_date,
  v int not null default 0,
  primary key (player, day)
);
create index if not exists gifts_day on muni.gifts (day);
alter table muni.fund enable row level security;
alter table muni.gifts enable row level security;

create or replace function public.muni_fund(p_token text default null, p_gift int default 0) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who_ uuid := muni.who(p_token); was int; took int := 0; tot bigint;
begin
  if p_token is not null and p_token <> '' and who_ is null then return jsonb_build_object('err', 'login'); end if;
  if who_ is not null and coalesce(p_gift, 0) > 0 then
    insert into muni.gifts (player) values (who_) on conflict do nothing;
    select g.v into was from muni.gifts g where g.player = who_ and g.day = current_date for update;
    took := greatest(0, least(p_gift, 3000 - was));
    if took > 0 then
      update muni.gifts g set v = g.v + took where g.player = who_ and g.day = current_date;
      update muni.fund f set total = f.total + took where f.one;
    end if;
  end if;
  select f.total into tot from muni.fund f;
  return jsonb_build_object('total', tot, 'took', took,
    'n', (select count(distinct g.player) from muni.gifts g where g.v > 0),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('n', x.name, 'v', x.s, 'me', x.id = who_) order by x.s desc, x.name), '[]'::jsonb) from (
      select p.id, p.name, sum(g.v)::int s from muni.gifts g join muni.players p on p.id = g.player
      where g.v > 0 and g.day >= date_trunc('month', current_date)::date group by p.id, p.name order by 3 desc, p.name limit 5) x));
end $$;
revoke all on function public.muni_fund(text, int) from public, authenticated;
grant execute on function public.muni_fund(text, int) to anon;
