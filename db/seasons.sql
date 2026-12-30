-- MUNI STAR seasons and crews. Run after records.sql. Running it again changes nothing.
-- A season is a calendar month in Mulligan (Los Angeles time). It has its own record board, which starts over; the all-time board never does.
create or replace function muni.season(p timestamptz default now()) returns text language sql stable set search_path = '' as $$ select to_char(p at time zone 'America/Los_Angeles', 'YYYY-MM') $$;
create or replace function muni.season_end(p text) returns timestamptz language sql stable set search_path = '' as $$ select ((p || '-01')::timestamp + interval '1 month') at time zone 'America/Los_Angeles' $$;

-- what the locals open every month with: their own records, a little easier
create table if not exists muni.season_seed (course text not null, kind text not null, v int not null, name text not null, primary key (course, kind));
insert into muni.season_seed (course, kind, v, name) values
  ('mulligan', 'low', 32, 'Mrs. Pak'), ('mulligan', 'drive', 290, 'Tiny Morales'), ('mulligan', 'putt', 34, 'Walt the Starter'), ('mulligan', 'pin2', 9, 'Lupe Ortega'), ('mulligan', 'pin6', 10, 'Coach Renfro'),
  ('coyote', 'low', 33, 'Lupe Ortega'), ('coyote', 'drive', 303, 'Tiny Morales'), ('coyote', 'putt', 37, 'Duck Delgado'), ('coyote', 'pin3', 10, 'Mrs. Pak'), ('coyote', 'pin6', 11, 'Walt the Starter'),
  ('harbor', 'low', 35, 'Mrs. Pak'), ('harbor', 'drive', 315, 'Tiny Morales'), ('harbor', 'putt', 42, 'Coach Renfro'), ('harbor', 'pin4', 11, 'Lupe Ortega'), ('harbor', 'pin7', 8, 'Walt the Starter'),
  ('quarry', 'low', 36, 'Coach Renfro'), ('quarry', 'drive', 311, 'Tiny Morales'), ('quarry', 'putt', 39, 'Lupe Ortega'), ('quarry', 'pin2', 11, 'Mrs. Pak'), ('quarry', 'pin6', 12, 'Duck Delgado'),
  ('lagoon', 'low', 37, 'Mrs. Pak'), ('lagoon', 'drive', 297, 'Tiny Morales'), ('lagoon', 'putt', 36, 'Walt the Starter'), ('lagoon', 'pin2', 11, 'Coach Renfro'), ('lagoon', 'pin5', 9, 'Lupe Ortega'),
  ('moon', 'low', 36, 'Duck Delgado'), ('moon', 'drive', 515, 'Tiny Morales'), ('moon', 'putt', 51, 'Mrs. Pak'), ('moon', 'pin2', 15, 'Walt the Starter'), ('moon', 'pin5', 18, 'Lupe Ortega')
on conflict (course, kind) do update set v = excluded.v, name = excluded.name;

create table if not exists muni.season_marks (
  season text not null,
  course text not null,
  kind text not null,
  v int not null,
  name text not null,
  player uuid references muni.players on delete set null,
  set_at timestamptz,
  primary key (season, course, kind)
);
create index if not exists season_marks_player on muni.season_marks (player);
-- each player's best nine on each course this month
create table if not exists muni.season_best (
  season text not null,
  player uuid not null references muni.players on delete cascade,
  course text not null,
  total int not null,
  at timestamptz not null default now(),
  primary key (season, player, course)
);
create index if not exists season_best_player on muni.season_best (player);
create table if not exists muni.season_paid (season text not null, player uuid not null references muni.players on delete cascade, primary key (season, player));
create index if not exists season_paid_player on muni.season_paid (player);
create table if not exists muni.champs (season text primary key, name text, pts int, crew text, crew_pts int);

create table if not exists muni.crews (
  id bigint generated always as identity primary key,
  code text not null unique,
  name text not null check (name ~ '^[A-Za-z0-9][A-Za-z0-9 &.''-]{1,16}[A-Za-z0-9.]$'),
  c1 text not null check (c1 ~ '^#[0-9a-f]{6}$'),
  c2 text not null check (c2 ~ '^#[0-9a-f]{6}$'),
  owner uuid references muni.players on delete set null,
  created_at timestamptz not null default now()
);
create unique index if not exists crews_name on muni.crews (lower(name));
create index if not exists crews_owner on muni.crews (owner);
create table if not exists muni.crew_players (
  player uuid primary key references muni.players on delete cascade,
  crew bigint not null references muni.crews on delete cascade,
  joined_at timestamptz not null default now()
);
create index if not exists crew_players_crew on muni.crew_players (crew);
-- nines signed while you were in the crew. These stay with the crew if you go
create table if not exists muni.crew_best (
  season text not null,
  crew bigint not null references muni.crews on delete cascade,
  player uuid not null references muni.players on delete cascade,
  course text not null,
  total int not null,
  primary key (season, crew, player, course)
);
create index if not exists crew_best_crew on muni.crew_best (crew);
create index if not exists crew_best_player on muni.crew_best (player);

do $$ declare t text; begin
  foreach t in array array['season_seed', 'season_marks', 'season_best', 'season_paid', 'champs', 'crews', 'crew_players', 'crew_best'] loop execute format('alter table muni.%I enable row level security', t); end loop;
end $$;

-- ---------- points ----------
-- ten for every stroke under sixty, more on the harder courses. A season record you hold is worth a hundred on top
create or replace function muni.pts(p_course text, p_total int) returns int language sql immutable set search_path = '' as $$
  select round(greatest(1, 60 - p_total) * 10 * case p_course when 'coyote' then 1.2 when 'harbor' then 1.4 when 'quarry' then 1.6 when 'lagoon' then 1.8 when 'moon' then 1.8 else 1 end)::int $$;

create or replace function muni.standings(p_season text) returns table (player uuid, pts int, pos int) language sql stable security definer set search_path = '' as $$
  with b as (select b.player, sum(muni.pts(b.course, b.total))::int p from muni.season_best b where b.season = p_season group by b.player),
  r as (select m.player, count(*)::int * 100 p from muni.season_marks m where m.season = p_season and m.player is not null group by m.player),
  t as (select b.player, b.p + coalesce(r.p, 0) p from b left join r on r.player = b.player)
  select t.player, t.p, (rank() over (order by t.p desc))::int from t $$;

-- a crew's four best players count
create or replace function muni.crew_table(p_season text) returns table (crew bigint, pts int, pos int) language sql stable security definer set search_path = '' as $$
  with p as (select c.crew, c.player, sum(muni.pts(c.course, c.total))::int p from muni.crew_best c where c.season = p_season group by c.crew, c.player),
  n as (select p.*, row_number() over (partition by p.crew order by p.p desc) k from p),
  t as (select n.crew, sum(n.p)::int p from n where n.k <= 4 group by n.crew)
  select t.crew, t.p, (rank() over (order by t.p desc))::int from t $$;

-- the first person through the door each month closes the old season and opens the new one
create or replace function muni.open_season() returns text language plpgsql security definer set search_path = '' as $$
declare s text := muni.season(); q record;
begin
  if exists (select 1 from muni.season_marks where season = s) then return s; end if;
  insert into muni.season_marks (season, course, kind, v, name) select s, course, kind, v, name from muni.season_seed on conflict do nothing;
  for q in select distinct season from muni.season_best where season < s and season not in (select season from muni.champs) loop
    insert into muni.champs (season, name, pts, crew, crew_pts)
      select q.season, (select p.name from muni.standings(q.season) t join muni.players p on p.id = t.player where t.pos = 1 order by p.created_at limit 1), (select t.pts from muni.standings(q.season) t where t.pos = 1 limit 1),
        (select c.name from muni.crew_table(q.season) t join muni.crews c on c.id = t.crew where t.pos = 1 order by c.id limit 1), (select t.pts from muni.crew_table(q.season) t where t.pos = 1 limit 1) on conflict do nothing;
  end loop;
  -- prizes can be picked up for three months
  delete from muni.season_best where season < muni.season(now() - interval '100 days');
  delete from muni.crew_best where season < muni.season(now() - interval '100 days');
  delete from muni.season_paid where season < muni.season(now() - interval '100 days');
  delete from muni.season_marks where season < muni.season(now() - interval '100 days');
  return s;
end $$;

create or replace function muni.season_marks_of(p_season text, p_me uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_object_agg(course, m) from (select course, jsonb_object_agg(kind, jsonb_build_object('v', v, 'who', name, 'mine', coalesce(player = p_me, false), 'real', player is not null)) m from muni.season_marks where season = p_season group by course) q $$;

create or replace function muni.take_season(p_me uuid, p_course text, p_kind text, p_v int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare s text := muni.open_season(); m muni.season_marks; n text; c int; low boolean := p_kind = 'low' or p_kind like 'pin%';
begin
  select cap into c from muni.marks where course = p_course and kind = p_kind;
  select * into m from muni.season_marks where season = s and course = p_course and kind = p_kind for update;
  if m.course is null or c is null or p_v is null or p_v < 1 or (low and p_v < c) or (not low and p_v > c) then return null; end if;
  if (low and p_v >= m.v) or (not low and p_v <= m.v) then return jsonb_build_object('took', false, 'v', m.v, 'who', m.name, 'mine', coalesce(m.player = p_me, false)); end if;
  select name into n from muni.players where id = p_me;
  update muni.season_marks set v = p_v, name = n, player = p_me, set_at = now() where season = s and course = p_course and kind = p_kind;
  return jsonb_build_object('took', true, 'v', p_v, 'who', n, 'mine', true, 'was', m.v, 'from', case when m.player = p_me then null else m.name end);
end $$;

-- ---------- the round, now with a season to play for ----------
create or replace function public.muni_mark(p_token text, p_round uuid, p_kind text, p_v int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token); r muni.rounds; o jsonb;
begin
  if v is null then return muni.err('login'); end if;
  select * into r from muni.rounds where id = p_round and player = v;
  if r.id is null or r.done_at is not null or r.started_at > now() - interval '8 seconds' or coalesce(p_kind, 'low') = 'low' then return muni.err('bad'); end if;
  o := muni.take(v, r.course, p_kind, p_v);
  if o ? 'err' then return o; end if;
  return o || jsonb_build_object('season', muni.take_season(v, r.course, p_kind, p_v));
end $$;

create or replace function public.muni_card(p_token text, p_round uuid, p_card jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := muni.who(p_token); r muni.rounds; t int; o jsonb; z jsonb; s text; k bigint; was int; st record;
begin
  if me is null then return muni.err('login'); end if;
  if not muni.card_ok(p_card) or jsonb_array_length(p_card) <> 9 then return muni.err('bad'); end if;
  t := muni.total(p_card);
  select * into r from muni.rounds where id = p_round and player = me for update;
  -- nobody plays nine in under four minutes
  if r.id is null or r.done_at is not null or r.started_at > now() - interval '4 minutes' then return muni.err('bad'); end if;
  if t < (select cap from muni.marks where course = r.course and kind = 'low') then return muni.err('bad'); end if;
  update muni.rounds set done_at = now(), card = p_card, total = t where id = r.id;
  -- keep each player's ten best here
  delete from muni.rounds where id in (select id from muni.rounds where player = me and course = r.course and done_at is not null order by total, done_at offset 10);
  o := muni.take(me, r.course, 'low', t);
  s := muni.open_season();
  was := coalesce((select pts from muni.standings(s) where player = me), 0);
  z := muni.take_season(me, r.course, 'low', t);
  insert into muni.season_best as b (season, player, course, total) values (s, me, r.course, t) on conflict (season, player, course) do update set total = excluded.total, at = now() where b.total > excluded.total;
  select crew into k from muni.crew_players where player = me;
  if k is not null then
    insert into muni.crew_best as b (season, crew, player, course, total) values (s, k, me, r.course, t) on conflict (season, crew, player, course) do update set total = excluded.total where b.total > excluded.total;
  end if;
  select * into st from muni.standings(s) where player = me;
  return o || jsonb_build_object('pos', (select 1 + count(*) from (select min(total) b from muni.rounds where course = r.course and done_at is not null and player <> me group by player) q where q.b <= t),
    'season', coalesce(z, '{}') || jsonb_build_object('pts', st.pts, 'rank', st.pos, 'gain', st.pts - was));
end $$;

create or replace function public.muni_board(p_token text default null, p_course text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token); s text := muni.open_season();
begin
  return jsonb_build_object('marks', muni.marks_of(v), 'course', p_course, 'season', jsonb_build_object('id', s, 'ends', muni.season_end(s), 'marks', muni.season_marks_of(s, v)), 'top', case when p_course is not null then (
    select coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'v', q.b, 'mine', coalesce(q.player = v, false)) order by q.b, q.at), '[]') from (
      select player, min(total) b, (array_agg(done_at order by total, done_at))[1] at from muni.rounds where course = p_course and done_at is not null group by player order by 2, 3 limit 10) q join muni.players p on p.id = q.player) end,
    'stop', case when p_course is not null then (
    select coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'v', q.total, 'mine', coalesce(q.player = v, false)) order by q.total, q.at), '[]') from (
      select * from muni.season_best where season = s and course = p_course order by total, at limit 10) q join muni.players p on p.id = q.player) end);
end $$;

-- ---------- the season: standings, crews, champions, prizes ----------
create or replace function muni.prize(p_pos int) returns int language sql immutable set search_path = '' as $$ select case when p_pos = 1 then 1000 when p_pos = 2 then 600 when p_pos = 3 then 300 when p_pos <= 10 then 150 else 50 end $$;

create or replace function public.muni_season(p_token text default null, p_do text default 'get') returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := muni.who(p_token); s text := muni.open_season(); d text; q record; won int; k boolean;
begin
  -- the most recent finished season you have a prize in
  if me is not null then select max(b.season) into d from muni.season_best b where b.player = me and b.season < s and not exists (select 1 from muni.season_paid p where p.player = me and p.season = b.season); end if;
  if p_do = 'claim' then
    if me is null then return muni.err('login'); end if;
    if d is null then return muni.err('bad'); end if;
    insert into muni.season_paid (season, player) values (d, me) on conflict do nothing;
    if not found then return muni.err('bad'); end if;
    select * into q from muni.standings(d) where player = me;
    k := exists (select 1 from muni.crew_best b join muni.crew_table(d) t on t.crew = b.crew and t.pos = 1 where b.season = d and b.player = me);
    won := muni.prize(q.pos) + case when k then 500 else 0 end;
    return jsonb_build_object('season', d, 'pos', q.pos, 'pts', q.pts, 'won', won, 'crew', k);
  end if;
  return jsonb_build_object('id', s, 'ends', muni.season_end(s), 'due', d,
    'players', (select count(*) from muni.standings(s)),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'pts', t.pts, 'pos', t.pos, 'crew', c.name, 'c1', c.c1, 'mine', coalesce(t.player = me, false)) order by t.pos, p.name), '[]') from (select * from muni.standings(s) order by pos limit 20) t join muni.players p on p.id = t.player left join muni.crew_players m on m.player = t.player left join muni.crews c on c.id = m.crew),
    'me', (select jsonb_build_object('pts', t.pts, 'pos', t.pos, 'marks', (select count(*) from muni.season_marks where season = s and player = me), 'best', (select jsonb_object_agg(course, jsonb_build_object('v', total, 'pts', muni.pts(course, total))) from muni.season_best where season = s and player = me)) from muni.standings(s) t where t.player = me),
    'crews', (select coalesce(jsonb_agg(jsonb_build_object('name', c.name, 'c1', c.c1, 'c2', c.c2, 'pts', t.pts, 'pos', t.pos, 'mine', exists (select 1 from muni.crew_players m where m.crew = c.id and m.player = me)) order by t.pos, c.name), '[]') from (select * from muni.crew_table(s) order by pos limit 10) t join muni.crews c on c.id = t.crew),
    'champs', (select coalesce(jsonb_agg(jsonb_build_object('season', season, 'name', name, 'pts', pts, 'crew', crew) order by season desc), '[]') from (select * from muni.champs order by season desc limit 12) h));
end $$;

-- ---------- crews ----------
create or replace function muni.crew_view(p_crew bigint, p_me uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  with s as (select muni.season() id), t as (select t.* from s, muni.crew_table(s.id) t where t.crew = p_crew)
  select jsonb_build_object('name', c.name, 'c1', c.c1, 'c2', c.c2, 'pts', coalesce((select pts from t), 0), 'pos', (select pos from t), 'in', exists (select 1 from muni.crew_players where crew = c.id and player = p_me), 'boss', coalesce(c.owner = p_me, false),
    'code', case when exists (select 1 from muni.crew_players where crew = c.id and player = p_me) then c.code end,
    'members', (select jsonb_agg(jsonb_build_object('name', p.name, 'mine', p.id = p_me, 'boss', coalesce(p.id = c.owner, false), 'ago', extract(epoch from now() - p.seen_at)::int, 'pts', coalesce((select sum(muni.pts(b.course, b.total)) from s, muni.crew_best b where b.season = s.id and b.crew = c.id and b.player = p.id), 0)) order by m.joined_at) from muni.crew_players m join muni.players p on p.id = m.player where m.crew = c.id))
  from muni.crews c where c.id = p_crew $$;

create or replace function public.muni_crew(p_token text, p_do text default 'get', p_arg jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token); mine bigint; c muni.crews; n text; w uuid; a text := lower(coalesce(p_arg ->> 'c1', '')); b text := lower(coalesce(p_arg ->> 'c2', ''));
begin
  if v is null then return muni.err('login'); end if;
  select crew into mine from muni.crew_players where player = v;
  if p_do in ('look', 'join') then
    select * into c from muni.crews where code = upper(trim(coalesce(p_arg ->> 'code', ''))) for update;
    if c.id is null then return muni.err('crewcode'); end if;
    if p_do = 'join' and mine is distinct from c.id then
      if mine is not null then return muni.err('increw'); end if;
      if (select count(*) from muni.crew_players where crew = c.id) >= 8 then return muni.err('crewfull'); end if;
      insert into muni.crew_players (player, crew) values (v, c.id) on conflict do nothing;
      if c.owner is null then update muni.crews set owner = v where id = c.id; end if;
    end if;
    return muni.crew_view(c.id, v);
  end if;
  if p_do = 'new' then
    if mine is not null then return muni.err('increw'); end if;
    n := regexp_replace(trim(coalesce(p_arg ->> 'name', '')), '\s+', ' ', 'g');
    if n !~ '^[A-Za-z0-9][A-Za-z0-9 &.''-]{1,16}[A-Za-z0-9.]$' then return muni.err('crewname'); end if;
    if not muni.name_ok(n) then return muni.err('clean'); end if;
    if a !~ '^#[0-9a-f]{6}$' or b !~ '^#[0-9a-f]{6}$' then return muni.err('bad'); end if;
    begin
      insert into muni.crews (code, name, c1, c2, owner) values (muni.code(5), n, a, b, v) returning * into c;
    exception when unique_violation then return muni.err('crewtaken');
    end;
    insert into muni.crew_players (player, crew) values (v, c.id);
    return muni.crew_view(c.id, v);
  end if;
  if mine is null then return jsonb_build_object('none', true); end if;
  select * into c from muni.crews where id = mine for update;
  if p_do = 'paint' and c.owner = v and a ~ '^#[0-9a-f]{6}$' and b ~ '^#[0-9a-f]{6}$' then
    update muni.crews set c1 = a, c2 = b where id = c.id;
  elsif p_do = 'kick' and c.owner = v then
    select p.id into w from muni.players p join muni.crew_players m on m.player = p.id where m.crew = c.id and lower(p.name) = lower(p_arg ->> 'name') and p.id <> v;
    delete from muni.crew_players where player = w;
  elsif p_do = 'leave' then
    delete from muni.crew_players where player = v;
    if not exists (select 1 from muni.crew_players where crew = c.id) then delete from muni.crews where id = c.id;
    elsif c.owner = v then update muni.crews set owner = (select player from muni.crew_players where crew = c.id order by joined_at limit 1) where id = c.id; end if;
    return jsonb_build_object('none', true);
  end if;
  return muni.crew_view(c.id, v);
end $$;

revoke all on all functions in schema muni from public, anon, authenticated;
revoke all on function public.muni_season(text, text), public.muni_crew(text, text, jsonb) from public, authenticated;
grant execute on function public.muni_season(text, text), public.muni_crew(text, text, jsonb) to anon;
notify pgrst, 'reload schema';
