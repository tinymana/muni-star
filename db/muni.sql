-- MUNI STAR online: name + PIN log-in, saved golfers, live groups of four, tournaments of sixteen.
-- Tables live in their own schema that the web API cannot see. The game only ever calls the muni_* functions.
create schema if not exists muni;
revoke all on schema muni from public, anon, authenticated;

create table muni.players (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '^[A-Za-z0-9][A-Za-z0-9 _.''-]{0,14}[A-Za-z0-9.]$'),
  pin_hash text not null,
  fails int not null default 0,
  locked_until timestamptz,
  data jsonb,
  data_at timestamptz,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now()
);
create unique index players_name on muni.players (lower(name));

create table muni.sessions (
  token_hash bytea primary key,
  player uuid not null references muni.players on delete cascade,
  seen_at timestamptz not null default now()
);
create index sessions_player on muni.sessions (player);

create table muni.groups (
  id bigint generated always as identity primary key,
  code text not null unique,
  chan text not null,
  host uuid not null references muni.players on delete cascade,
  course text not null,
  mode text not null check (mode in ('stroke', 'skins', 'scramble', 'teams')),
  state text not null default 'lobby' check (state in ('lobby', 'play', 'done')),
  setup jsonb not null,
  live jsonb,
  ver int not null default 0,
  created_at timestamptz not null default now()
);
create index groups_host on muni.groups (host);

create table muni.group_players (
  grp bigint not null references muni.groups on delete cascade,
  player uuid not null references muni.players on delete cascade,
  seat int not null check (seat between 0 and 3),
  team int not null default 0 check (team in (0, 1)),
  kit jsonb,
  card jsonb not null default '[]',
  gone boolean not null default false,
  seen_at timestamptz not null default now(),
  primary key (grp, player),
  unique (grp, seat)
);
create index group_players_player on muni.group_players (player);

create table muni.cups (
  id bigint generated always as identity primary key,
  code text not null unique,
  name text not null check (length(name) between 1 and 28),
  host uuid not null references muni.players on delete cascade,
  course text not null,
  setup jsonb not null,
  purse int not null default 100,
  ends_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index cups_host on muni.cups (host);

create table muni.cup_players (
  cup bigint not null references muni.cups on delete cascade,
  player uuid not null references muni.players on delete cascade,
  card jsonb not null default '[]',
  started_at timestamptz,
  done_at timestamptz,
  paid boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (cup, player)
);
create index cup_players_player on muni.cup_players (player);

alter table muni.players enable row level security;
alter table muni.sessions enable row level security;
alter table muni.groups enable row level security;
alter table muni.group_players enable row level security;
alter table muni.cups enable row level security;
alter table muni.cup_players enable row level security;

-- ---------- helpers, not callable from the web ----------
create function muni.err(p text) returns jsonb language sql immutable set search_path = '' as $$ select jsonb_build_object('err', p) $$;

create function muni.who(p_token text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if p_token is null or length(p_token) <> 64 then return null; end if;
  update muni.sessions set seen_at = now() where token_hash = extensions.digest(p_token, 'sha256') returning player into v;
  if v is not null then update muni.players set seen_at = now() where id = v; end if;
  return v;
end $$;

create function muni.open_session(p_player uuid) returns text language plpgsql security definer set search_path = '' as $$
declare t text := encode(extensions.gen_random_bytes(32), 'hex');
begin
  delete from muni.sessions where seen_at < now() - interval '180 days';
  -- the ten most recent phones and computers stay signed in
  delete from muni.sessions where player = p_player and token_hash not in (select token_hash from muni.sessions where player = p_player order by seen_at desc limit 9);
  insert into muni.sessions (token_hash, player) values (extensions.digest(t, 'sha256'), p_player);
  return t;
end $$;

create function muni.code(n int) returns text language plpgsql volatile set search_path = '' as $$
declare a text := 'BCDFGHJKLMNPQRSTVWXZ'; b bytea := extensions.gen_random_bytes(n); s text := '';
begin
  for i in 0..n - 1 loop s := s || substr(a, 1 + get_byte(b, i) % 20, 1); end loop;
  return s;
end $$;

create function muni.card_ok(p jsonb) returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(p) = 'array' and jsonb_array_length(p) <= 9 and not exists (
    select 1 from jsonb_array_elements(p) e where jsonb_typeof(e) <> 'number' or (e::text)::numeric not between 1 and 14 or (e::text)::numeric <> trunc((e::text)::numeric))
$$;
create function muni.total(p jsonb) returns int language sql immutable set search_path = '' as $$ select coalesce(sum((e::text)::int), 0)::int from jsonb_array_elements(p) e $$;

create function muni.setup_ok(p jsonb) returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(p) = 'object' and octet_length(p::text) < 2000 $$;

create function muni.group_view(p_grp bigint, p_me uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('code', g.code, 'chan', g.chan, 'course', g.course, 'mode', g.mode, 'state', g.state, 'setup', g.setup, 'live', g.live, 'ver', g.ver,
    'me', (select seat from muni.group_players where grp = g.id and player = p_me),
    'host', (select seat from muni.group_players where grp = g.id and player = g.host),
    'players', (select coalesce(jsonb_agg(jsonb_build_object('seat', q.seat, 'name', p.name, 'team', q.team, 'kit', q.kit, 'card', q.card, 'gone', q.gone, 'ago', extract(epoch from now() - q.seen_at)::int) order by q.seat), '[]')
      from muni.group_players q join muni.players p on p.id = q.player where q.grp = g.id))
  from muni.groups g where g.id = p_grp $$;

create function muni.cup_view(p_cup bigint, p_me uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  with q as (
    select c.player, p.name, c.card, c.started_at, c.done_at, c.paid, muni.total(c.card) tot, jsonb_array_length(c.card) thru
    from muni.cup_players c join muni.players p on p.id = c.player where c.cup = p_cup),
  r as (select *, case when done_at is not null then rank() over (partition by done_at is not null order by tot) end pos from q)
  select jsonb_build_object('code', k.code, 'name', k.name, 'course', k.course, 'setup', k.setup, 'purse', k.purse, 'ends', k.ends_at, 'over', now() >= k.ends_at,
    'host', (select name from muni.players where id = k.host),
    'me', (select jsonb_build_object('card', card, 'started', started_at is not null, 'done', done_at is not null, 'paid', paid, 'pos', pos) from r where player = p_me),
    'field', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'card', card, 'thru', thru, 'started', started_at is not null, 'done', done_at is not null, 'pos', pos, 'you', player = p_me) order by pos nulls last, started_at nulls last, name), '[]') from r))
  from muni.cups k where k.id = p_cup $$;

-- ---------- log in ----------
create function public.muni_join(p_name text, p_pin text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare n text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'); v uuid;
begin
  if n !~ '^[A-Za-z0-9][A-Za-z0-9 _.''-]{0,14}[A-Za-z0-9.]$' then return muni.err('name'); end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4,8}$' then return muni.err('pin'); end if;
  if exists (select 1 from muni.players where lower(name) = lower(n)) then return muni.err('taken'); end if;
  insert into muni.players (name, pin_hash) values (n, extensions.crypt(p_pin, extensions.gen_salt('bf', 8))) returning id into v;
  return jsonb_build_object('token', muni.open_session(v), 'name', n);
exception when unique_violation then return muni.err('taken');
end $$;

create function public.muni_login(p_name text, p_pin text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p muni.players;
begin
  select * into p from muni.players where lower(name) = lower(regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g')) for update;
  if p.id is null then return muni.err('nobody'); end if;
  if p.locked_until > now() then return jsonb_build_object('err', 'locked', 'mins', ceil(extract(epoch from p.locked_until - now()) / 60)::int); end if;
  if extensions.crypt(coalesce(p_pin, ''), p.pin_hash) <> p.pin_hash then
    -- five wrong guesses, then a wait that doubles from ten minutes up to a day
    update muni.players set fails = p.fails + 1, locked_until = case when p.fails + 1 >= 5 then now() + least(interval '1 day', interval '10 minutes' * (2 ^ least(p.fails - 4, 8))) end where id = p.id;
    if p.fails + 1 >= 5 then return jsonb_build_object('err', 'locked', 'mins', (least(1440, 10 * (2 ^ least(p.fails - 4, 8))))::int); end if;
    return jsonb_build_object('err', 'wrong', 'left', 4 - p.fails);
  end if;
  update muni.players set fails = 0, locked_until = null, seen_at = now() where id = p.id;
  return jsonb_build_object('token', muni.open_session(p.id), 'name', p.name, 'data', p.data, 'at', p.data_at);
end $$;

create function public.muni_logout(p_token text) returns jsonb language sql security definer set search_path = '' as $$
  with d as (delete from muni.sessions where length(p_token) = 64 and token_hash = extensions.digest(p_token, 'sha256') returning 1) select jsonb_build_object('ok', true) $$;

create function public.muni_load(p_token text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token);
begin
  if v is null then return muni.err('login'); end if;
  return (select jsonb_build_object('name', name, 'data', data, 'at', data_at) from muni.players where id = v);
end $$;

create function public.muni_save(p_token text, p_data jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token);
begin
  if v is null then return muni.err('login'); end if;
  if jsonb_typeof(p_data) <> 'object' or octet_length(p_data::text) > 150000 then return muni.err('size'); end if;
  update muni.players set data = p_data, data_at = now() where id = v;
  return jsonb_build_object('at', now());
end $$;

-- ---------- live groups ----------
create function public.muni_group_new(p_token text, p_course text, p_mode text, p_setup jsonb, p_kit jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token); g bigint;
begin
  if v is null then return muni.err('login'); end if;
  if coalesce(p_course, '') !~ '^[a-z]{2,16}$' or coalesce(p_mode, '') not in ('stroke', 'skins', 'scramble', 'teams') or not muni.setup_ok(p_setup) or octet_length(p_kit::text) > 4000 then return muni.err('bad'); end if;
  delete from muni.groups where created_at < now() - interval '3 days' or (host = v and state = 'lobby');
  insert into muni.groups (code, chan, host, course, mode, setup) values (muni.code(5), encode(extensions.gen_random_bytes(12), 'hex'), v, p_course, p_mode, p_setup) returning id into g;
  insert into muni.group_players (grp, player, seat, kit) values (g, v, 0, p_kit);
  return muni.group_view(g, v);
end $$;

create function public.muni_group_join(p_token text, p_code text, p_kit jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token); g muni.groups; s int;
begin
  if v is null then return muni.err('login'); end if;
  if octet_length(p_kit::text) > 4000 then return muni.err('bad'); end if;
  select * into g from muni.groups where code = upper(trim(p_code)) for update;
  if g.id is null then return muni.err('code'); end if;
  if exists (select 1 from muni.group_players where grp = g.id and player = v) then
    update muni.group_players set gone = false, seen_at = now(), kit = p_kit where grp = g.id and player = v;
    return muni.group_view(g.id, v);
  end if;
  if g.state <> 'lobby' then return muni.err('started'); end if;
  select min(n) into s from generate_series(0, 3) n where not exists (select 1 from muni.group_players where grp = g.id and seat = n);
  if s is null then return muni.err('full'); end if;
  insert into muni.group_players (grp, player, seat, team, kit) values (g.id, v, s, s % 2, p_kit);
  return muni.group_view(g.id, v);
end $$;

-- everything a player in the group may change, in one place
create function public.muni_group(p_token text, p_code text, p_do text default 'get', p_arg jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token); g muni.groups; me muni.group_players; n int;
begin
  if v is null then return muni.err('login'); end if;
  if p_do = 'get' then select * into g from muni.groups where code = upper(trim(p_code));
  else select * into g from muni.groups where code = upper(trim(p_code)) for update; end if;
  select * into me from muni.group_players where grp = g.id and player = v;
  if g.id is null or me.player is null then return muni.err('code'); end if;
  update muni.group_players set seen_at = now(), gone = (p_do = 'leave') where grp = g.id and player = v;
  if p_do = 'team' and g.state = 'lobby' then
    update muni.group_players set team = 1 - team where grp = g.id and player = v;
  elsif p_do = 'mode' and g.state = 'lobby' and g.host = v and p_arg #>> '{}' in ('stroke', 'skins', 'scramble', 'teams') then
    update muni.groups set mode = p_arg #>> '{}' where id = g.id;
  elsif p_do = 'start' and g.state = 'lobby' and g.host = v then
    select count(*) into n from muni.group_players where grp = g.id;
    if n < 2 then return muni.err('few'); end if;
    if g.mode = 'teams' and (n <> 4 or (select sum(team) from muni.group_players where grp = g.id) <> 2) then return muni.err('teams'); end if;
    update muni.groups set state = 'play', ver = ver + 1 where id = g.id;
  elsif p_do = 'card' and g.state = 'play' and muni.card_ok(p_arg) and jsonb_array_length(p_arg) >= jsonb_array_length(me.card) then
    update muni.group_players set card = p_arg where grp = g.id and player = v;
  elsif p_do = 'live' and g.state = 'play' and octet_length(p_arg::text) < 2000 and (p_arg ->> 'ver')::int = g.ver + 1 then
    -- the shared ball in a scramble: only the next step counts, so two people cannot both move it
    update muni.groups set live = p_arg, ver = g.ver + 1 where id = g.id;
  elsif p_do = 'leave' and g.state = 'lobby' then
    if g.host = v then delete from muni.groups where id = g.id; else delete from muni.group_players where grp = g.id and player = v; end if;
    return jsonb_build_object('ok', true);
  end if;
  if p_do = 'card' and not exists (select 1 from muni.group_players where grp = g.id and not gone and jsonb_array_length(card) < 9) then
    update muni.groups set state = 'done' where id = g.id;
  end if;
  return muni.group_view(g.id, v);
end $$;

-- the group you were in when your phone rang
create function public.muni_group_mine(p_token text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token); g bigint;
begin
  if v is null then return muni.err('login'); end if;
  select q.grp into g from muni.group_players q join muni.groups k on k.id = q.grp where q.player = v and k.state in ('lobby', 'play') and jsonb_array_length(q.card) < 9 and not q.gone and k.created_at > now() - interval '6 hours' order by k.created_at desc limit 1;
  if g is null then return jsonb_build_object('none', true); end if;
  return muni.group_view(g, v);
end $$;

-- ---------- tournaments ----------
create function public.muni_cup_new(p_token text, p_name text, p_course text, p_setup jsonb, p_purse int, p_ends timestamptz) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token); c bigint;
begin
  if v is null then return muni.err('login'); end if;
  if coalesce(p_course, '') !~ '^[a-z]{2,16}$' or not muni.setup_ok(p_setup) or p_purse is null or p_purse not between 10 and 1000 or length(trim(coalesce(p_name, ''))) not between 1 and 28 then return muni.err('bad'); end if;
  if p_ends is null or p_ends < now() + interval '5 minutes' or p_ends > now() + interval '15 days' then return muni.err('ends'); end if;
  if (select count(*) from muni.cups where host = v and ends_at > now()) >= 5 then return muni.err('many'); end if;
  delete from muni.cups where ends_at < now() - interval '60 days';
  insert into muni.cups (code, name, host, course, setup, purse, ends_at) values (muni.code(5), trim(p_name), v, p_course, p_setup, p_purse, p_ends) returning id into c;
  insert into muni.cup_players (cup, player) values (c, v);
  return muni.cup_view(c, v);
end $$;

create function public.muni_cup(p_token text, p_code text, p_do text default 'get', p_arg jsonb default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token); c muni.cups; me muni.cup_players; r jsonb; k int; n int; w int;
begin
  if v is null then return muni.err('login'); end if;
  if p_do = 'get' then select * into c from muni.cups where code = upper(trim(p_code));
  else select * into c from muni.cups where code = upper(trim(p_code)) for update; end if;
  if c.id is null then return muni.err('code'); end if;
  select * into me from muni.cup_players where cup = c.id and player = v;
  if p_do = 'join' and me.player is null then
    if now() >= c.ends_at then return muni.err('over'); end if;
    if (select count(*) from muni.cup_players where cup = c.id) >= 16 then return muni.err('full'); end if;
    insert into muni.cup_players (cup, player) values (c.id, v);
  elsif p_do = 'start' and me.player is not null and me.started_at is null then
    if now() >= c.ends_at then return muni.err('over'); end if;
    update muni.cup_players set started_at = now() where cup = c.id and player = v;
  elsif p_do = 'card' and me.started_at is not null and me.done_at is null then
    -- a round under way at the bell gets an hour to finish
    if now() >= c.ends_at + interval '1 hour' then return muni.err('over'); end if;
    -- holes already on the card cannot be rewritten
    if muni.card_ok(p_arg) and jsonb_array_length(p_arg) >= jsonb_array_length(me.card)
      and not exists (select 1 from jsonb_array_elements(me.card) with ordinality o(e, i) where p_arg -> (o.i - 1)::int is distinct from o.e) then
      update muni.cup_players set card = p_arg, done_at = case when jsonb_array_length(p_arg) = 9 then now() end where cup = c.id and player = v;
    end if;
  elsif p_do = 'claim' and me.done_at is not null and not me.paid and now() >= c.ends_at + interval '1 hour' then
    update muni.cup_players set paid = true where cup = c.id and player = v;
    r := muni.cup_view(c.id, v);
    k := (r #>> '{me,pos}')::int;
    select count(*) into n from muni.cup_players where cup = c.id and done_at is not null;
    -- everyone who finished puts the purse in: the winner takes half, then 30, then 20 percent
    w := case when n = 1 then c.purse when n = 2 then case k when 1 then 2 * c.purse * 7 / 10 when 2 then 2 * c.purse * 3 / 10 end else case k when 1 then n * c.purse / 2 when 2 then n * c.purse * 3 / 10 when 3 then n * c.purse / 5 end end;
    return r || jsonb_build_object('won', coalesce(w, 0));
  end if;
  return muni.cup_view(c.id, v);
end $$;

create function public.muni_cups(p_token text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token);
begin
  if v is null then return muni.err('login'); end if;
  return (select jsonb_build_object('cups', coalesce(jsonb_agg(muni.cup_view(k.id, v) order by k.ends_at desc), '[]')) from (
    select c.id, c.ends_at from muni.cups c join muni.cup_players q on q.cup = c.id where q.player = v and c.ends_at > now() - interval '14 days' order by c.ends_at desc limit 12) k);
end $$;

create function public.muni_ping() returns jsonb language sql stable security definer set search_path = '' as $$ select jsonb_build_object('ok', true, 'now', now()) $$;

-- only the functions above can be called from the game
revoke all on all functions in schema muni from public, anon, authenticated;
do $$ declare f record; begin
  for f in select p.oid::regprocedure s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'muni\_%' loop
    execute format('revoke all on function %s from public, authenticated', f.s);
    execute format('grant execute on function %s to anon', f.s);
  end loop;
end $$;
