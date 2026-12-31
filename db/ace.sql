-- The ace pot: one pot that everybody pays into at the starter's window, and whoever makes a hole in one takes the lot.
-- Run it after records.sql. It is dollars from the game, never real money. You have to be in for today and out on a round
-- the clubhouse knows about, one win a round and one a day, and what is left behind is what the starter puts in to get it going again.
create table if not exists muni.ace (
  one boolean primary key default true check (one),
  pot int not null default 200 check (pot >= 0),
  last jsonb
);
insert into muni.ace default values on conflict do nothing;
create table if not exists muni.ace_in (
  player uuid not null references muni.players on delete cascade,
  day date not null default current_date,
  n int not null default 0,
  at timestamptz not null default now(),
  primary key (player, day)
);
create table if not exists muni.ace_won (
  round uuid primary key references muni.rounds on delete cascade,
  player uuid not null references muni.players on delete cascade,
  hole int not null,
  v int not null,
  at timestamptz not null default now()
);
create index if not exists ace_won_player on muni.ace_won (player, at);
alter table muni.ace enable row level security;
alter table muni.ace_in enable row level security;
alter table muni.ace_won enable row level security;

create or replace function public.muni_ace(p_token text default null, p_in int default 0, p_round uuid default null, p_hole int default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare who_ uuid := muni.who(p_token); had int; took int := 0; won int := 0; a muni.ace; c text;
begin
  if p_token is not null and p_token <> '' and who_ is null then return jsonb_build_object('err', 'login'); end if;
  if who_ is not null and coalesce(p_in, 0) > 0 then
    insert into muni.ace_in (player) values (who_) on conflict do nothing;
    select i.n into had from muni.ace_in i where i.player = who_ and i.day = current_date for update;
    took := greatest(0, least(p_in, 60 - had));
    if took > 0 then
      update muni.ace_in i set n = i.n + took, at = now() where i.player = who_ and i.day = current_date;
      update muni.ace p set pot = least(p.pot + took, 1000000) where p.one;
    end if;
  end if;
  if who_ is not null and p_round is not null and p_hole between 1 and 9 then
    select r.course into c from muni.rounds r where r.id = p_round and r.player = who_ and r.started_at > now() - interval '8 hours';
    if c is not null
      and exists (select 1 from muni.ace_in i where i.player = who_ and i.n > 0 and i.at > now() - interval '8 hours')
      and not exists (select 1 from muni.ace_won w where w.round = p_round or (w.player = who_ and w.at > now() - interval '20 hours')) then
      select * into a from muni.ace p where p.one for update;
      won := a.pot;
      insert into muni.ace_won (round, player, hole, v) values (p_round, who_, p_hole, won);
      update muni.ace p set pot = 200, last = jsonb_build_object('n', (select q.name from muni.players q where q.id = who_), 'c', c, 'h', p_hole, 'v', won, 'at', now()) where p.one;
    end if;
  end if;
  select * into a from muni.ace p where p.one;
  return jsonb_build_object('pot', a.pot, 'last', a.last, 'took', took, 'won', won);
end $$;
revoke all on function public.muni_ace(text, int, uuid, int) from public, authenticated;
grant execute on function public.muni_ace(text, int, uuid, int) to anon;
