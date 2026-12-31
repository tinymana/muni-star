-- Lockers. Everybody who is logged in has one, anybody can look inside, and you can leave a ball in somebody else's.
-- What is on the shelves is only for show: nothing in here is worth anything to the boards. Run after ace.sql. Safe to run again.
create table if not exists muni.lockers (
  player uuid primary key references muni.players on delete cascade,
  card jsonb not null,
  looks int not null default 0,
  at timestamptz not null default now()
);
create table if not exists muni.locker_looks (
  player uuid not null references muni.players on delete cascade,
  visitor uuid not null references muni.players on delete cascade,
  day date not null default current_date,
  gave boolean not null default false,
  primary key (player, visitor, day)
);
create table if not exists muni.locker_gifts (
  id bigint generated always as identity primary key,
  player uuid not null references muni.players on delete cascade,
  visitor uuid references muni.players on delete set null,
  kind text not null check (kind ~ '^[a-z][a-z0-9_]{0,15}$'),
  at timestamptz not null default now()
);
create index if not exists locker_gifts_player on muni.locker_gifts (player, id);
create index if not exists locker_gifts_visitor on muni.locker_gifts (visitor);
create index if not exists locker_looks_visitor on muni.locker_looks (visitor);
alter table muni.lockers enable row level security;
alter table muni.locker_looks enable row level security;
alter table muni.locker_gifts enable row level security;

-- p_do: put (your own card, and what people left you), took (you have those now), look (somebody's), leave (a ball in somebody's)
create or replace function public.muni_locker(p_token text default null, p_do text default 'look', p_name text default null, p_card jsonb default null, p_kind text default null, p_id bigint default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who_ uuid := muni.who(p_token); them uuid; nm text; l muni.lockers; fresh int;
begin
  if p_token is not null and p_token <> '' and who_ is null then return muni.err('login'); end if;
  if p_do in ('put', 'took', 'leave') and who_ is null then return muni.err('login'); end if;
  if p_do = 'put' then
    if p_card is null or jsonb_typeof(p_card) <> 'object' or octet_length(p_card::text) > 7000 then return muni.err('card'); end if;
    insert into muni.lockers as k (player, card) values (who_, p_card)
      on conflict (player) do update set card = excluded.card, at = now() returning * into l;
    return jsonb_build_object('looks', l.looks, 'gifts', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'k', g.kind, 'n', p.name) order by g.id)
      from (select * from muni.locker_gifts x where x.player = who_ order by x.id limit 20) g left join muni.players p on p.id = g.visitor), '[]'::jsonb));
  end if;
  if p_do = 'took' then
    delete from muni.locker_gifts g where g.player = who_ and g.id <= coalesce(p_id, 0);
    return jsonb_build_object('ok', true);
  end if;
  select p.id, p.name into them, nm from muni.players p where lower(p.name) = lower(coalesce(p_name, ''));
  if them is null then return muni.err('empty'); end if;
  if p_do = 'leave' then
    if them = who_ then return muni.err('own'); end if;
    if p_kind is null or p_kind !~ '^[a-z][a-z0-9_]{0,15}$' then return muni.err('card'); end if;
    if not exists (select 1 from muni.lockers k where k.player = them) then return muni.err('empty'); end if;
    if (select count(*) from muni.locker_gifts g where g.player = them) >= 20 then return muni.err('lockerfull'); end if;
    if (select count(*) from muni.locker_looks v where v.visitor = who_ and v.day = current_date and v.gave) >= 10 then return muni.err('lockerday'); end if;
    insert into muni.locker_looks as v (player, visitor, gave) values (them, who_, true)
      on conflict (player, visitor, day) do update set gave = true where not v.gave;
    get diagnostics fresh = row_count;
    if fresh = 0 then return muni.err('lockeronce'); end if;
    insert into muni.locker_gifts (player, visitor, kind) values (them, who_, p_kind);
    return jsonb_build_object('ok', true);
  end if;
  if p_do <> 'look' then return muni.err('card'); end if;
  if not exists (select 1 from muni.lockers k where k.player = them) then return muni.err('empty'); end if;
  -- one look a day from each person counts
  if who_ is not null and who_ <> them then
    insert into muni.locker_looks (player, visitor) values (them, who_) on conflict do nothing;
    get diagnostics fresh = row_count;
    if fresh > 0 then update muni.lockers k set looks = k.looks + 1 where k.player = them; end if;
  end if;
  select * into l from muni.lockers k where k.player = them;
  return jsonb_build_object('name', nm, 'card', l.card, 'looks', l.looks, 'mine', them = who_,
    'gave', exists (select 1 from muni.locker_looks v where v.player = them and v.visitor = who_ and v.day = current_date and v.gave));
end $$;
revoke all on function public.muni_locker(text, text, text, jsonb, text, bigint) from public, authenticated;
grant execute on function public.muni_locker(text, text, text, jsonb, text, bigint) to anon;
