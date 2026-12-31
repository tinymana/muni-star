-- MUNI STAR course records: one board that every phone shares. Run once, after muni.sql. Running it again changes nothing.
-- One holder per record. Ties stay with whoever got there first.
create table if not exists muni.rounds (
  id uuid primary key default gen_random_uuid(),
  player uuid not null references muni.players on delete cascade,
  course text not null,
  started_at timestamptz not null default now(),
  done_at timestamptz,
  card jsonb,
  total int
);
create index if not exists rounds_player on muni.rounds (player, started_at);
create index if not exists rounds_best on muni.rounds (course, total) where done_at is not null;

-- kind is low, drive, putt, or pin and a hole number. cap is the best that the game's own physics allows
create table if not exists muni.marks (
  course text not null,
  kind text not null,
  v int not null,
  name text not null,
  player uuid references muni.players on delete set null,
  set_at timestamptz,
  cap int not null,
  primary key (course, kind)
);
create index if not exists marks_player on muni.marks (player);

create table if not exists muni.news (
  id bigint generated always as identity primary key,
  player uuid not null references muni.players on delete cascade,
  course text not null,
  kind text not null,
  was int not null,
  v int not null,
  by_name text not null,
  at timestamptz not null default now()
);
create index if not exists news_player on muni.news (player);

alter table muni.rounds enable row level security;
alter table muni.marks enable row level security;
alter table muni.news enable row level security;

-- the locals hold everything until somebody takes it
insert into muni.marks (course, kind, v, name, cap) values
  ('mulligan', 'low', 29, 'Mrs. Pak', 20), ('mulligan', 'drive', 305, 'Tiny Morales', 480), ('mulligan', 'putt', 44, 'Walt the Starter', 150), ('mulligan', 'pin2', 5, 'Lupe Ortega', 1), ('mulligan', 'pin6', 6, 'Coach Renfro', 1),
  ('coyote', 'low', 30, 'Lupe Ortega', 20), ('coyote', 'drive', 318, 'Tiny Morales', 480), ('coyote', 'putt', 47, 'Duck Delgado', 150), ('coyote', 'pin3', 6, 'Mrs. Pak', 1), ('coyote', 'pin6', 7, 'Walt the Starter', 1),
  ('harbor', 'low', 34, 'Mrs. Pak', 20), ('harbor', 'drive', 334, 'Tiny Morales', 480), ('harbor', 'putt', 52, 'Coach Renfro', 150), ('harbor', 'pin4', 7, 'Lupe Ortega', 1), ('harbor', 'pin7', 4, 'Walt the Starter', 1),
  ('quarry', 'low', 33, 'Coach Renfro', 20), ('quarry', 'drive', 326, 'Tiny Morales', 480), ('quarry', 'putt', 49, 'Lupe Ortega', 150), ('quarry', 'pin2', 7, 'Mrs. Pak', 1), ('quarry', 'pin6', 8, 'Duck Delgado', 1),
  ('lagoon', 'low', 37, 'Mrs. Pak', 20), ('lagoon', 'drive', 312, 'Tiny Morales', 480), ('lagoon', 'putt', 46, 'Walt the Starter', 150), ('lagoon', 'pin2', 7, 'Coach Renfro', 1), ('lagoon', 'pin5', 5, 'Lupe Ortega', 1),
  ('moon', 'low', 34, 'Duck Delgado', 20), ('moon', 'drive', 545, 'Tiny Morales', 1000), ('moon', 'putt', 61, 'Mrs. Pak', 250), ('moon', 'pin2', 11, 'Walt the Starter', 1), ('moon', 'pin5', 14, 'Lupe Ortega', 1)
on conflict do nothing;

-- names other people will see
create or replace function muni.name_ok(p text) returns boolean language sql immutable set search_path = '' as $$
  with n as (select translate(lower(p), '0134578@$!', 'oieastbasi') t), s as (select regexp_replace(t, '[^a-z]', '', 'g') flat, regexp_split_to_array(t, '[^a-z]+') words from n)
  select not exists (select 1 from s, unnest(string_to_array(convert_from(decode('ZnVjayxzaGl0LGN1bnQsbmlnZyxmYWdnLGZhZ2dvdCx3ZXRiYWNrLHRyYW5ueSxyZXRhcmQscmFwaXN0LGhpdGxlcixuYXppLHBvcm4scHVzc3ksd2hvcmUsc2x1dCxwZW5pcyx2YWdpbmEsZGlsZG8saml6eixwZWRvcGgsbW9sZXN0LGJpdGNoLGFzc2hvbGUsa2tr', 'base64'), 'UTF8'), ',')) w where position(w in s.flat) > 0)
    and not exists (select 1 from s, unnest(string_to_array(convert_from(decode('YXNzLHRpdCx0aXRzLGN1bSxmYWcsZHlrZSxzcGljLGtpa2UsY2hpbmssZ29vayxjb29uLHJhcGUscmFwZXMsY29jayxjb2NrcyxhbmFsLGFudXMsbmlnLGhvbW8samFwLGlzaXMsdGFyZCxzbGFnLHR3YXQsd2Fuaw==', 'base64'), 'UTF8'), ',')) w where w = any (s.words) or w = s.flat)
$$;

create or replace function public.muni_join(p_name text, p_pin text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare n text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g'); v uuid;
begin
  if n !~ '^[A-Za-z0-9][A-Za-z0-9 _.''-]{0,14}[A-Za-z0-9.]$' then return muni.err('name'); end if;
  if not muni.name_ok(n) then return muni.err('clean'); end if;
  if coalesce(p_pin, '') !~ '^[0-9]{4,8}$' then return muni.err('pin'); end if;
  if exists (select 1 from muni.players where lower(name) = lower(n)) or exists (select 1 from muni.marks where player is null and lower(name) = lower(n)) then return muni.err('taken'); end if;
  insert into muni.players (name, pin_hash) values (n, extensions.crypt(p_pin, extensions.gen_salt('bf', 8))) returning id into v;
  return jsonb_build_object('token', muni.open_session(v), 'name', n);
exception when unique_violation then return muni.err('taken');
end $$;

create or replace function muni.marks_of(p_me uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_object_agg(course, m) from (select course, jsonb_object_agg(kind, jsonb_build_object('v', v, 'who', name, 'mine', coalesce(player = p_me, false), 'real', player is not null)) m from muni.marks group by course) q $$;

-- take a record if it is better, and leave a note for whoever had it
create or replace function muni.take(p_me uuid, p_course text, p_kind text, p_v int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare m muni.marks; n text; low boolean := p_kind = 'low' or p_kind like 'pin%';
begin
  select * into m from muni.marks where course = p_course and kind = p_kind for update;
  if m.course is null or p_v is null or p_v < 1 or (low and p_v < m.cap) or (not low and p_v > m.cap) then return muni.err('bad'); end if;
  if (low and p_v >= m.v) or (not low and p_v <= m.v) then
    return jsonb_build_object('took', false, 'v', m.v, 'who', m.name, 'mine', coalesce(m.player = p_me, false));
  end if;
  select name into n from muni.players where id = p_me;
  if m.player is not null and m.player <> p_me then
    -- one note per record: the newest is the one that matters
    delete from muni.news where player = m.player and course = p_course and kind = p_kind;
    insert into muni.news (player, course, kind, was, v, by_name) values (m.player, p_course, p_kind, m.v, p_v, n);
  end if;
  delete from muni.news where player = p_me and course = p_course and kind = p_kind;
  update muni.marks set v = p_v, name = n, player = p_me, set_at = now() where course = p_course and kind = p_kind;
  return jsonb_build_object('took', true, 'v', p_v, 'who', n, 'mine', true, 'was', m.v, 'from', case when m.player = p_me then null else m.name end);
end $$;

-- teeing off. Only a round that was started here can set a record
create or replace function public.muni_round(p_token text, p_course text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token); r uuid;
begin
  if v is null then return muni.err('login'); end if;
  if not exists (select 1 from muni.marks where course = p_course) then return muni.err('bad'); end if;
  if (select count(*) from muni.rounds where player = v and started_at > now() - interval '1 day') >= 150 then return muni.err('bad'); end if;
  delete from muni.rounds where player = v and done_at is null and started_at < now() - interval '16 days';
  insert into muni.rounds (player, course) values (v, p_course) returning id into r;
  return jsonb_build_object('id', r);
end $$;

-- a drive, a putt or a tee shot
create or replace function public.muni_mark(p_token text, p_round uuid, p_kind text, p_v int) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token); r muni.rounds;
begin
  if v is null then return muni.err('login'); end if;
  select * into r from muni.rounds where id = p_round and player = v;
  if r.id is null or r.done_at is not null or r.started_at > now() - interval '8 seconds' or coalesce(p_kind, 'low') = 'low' then return muni.err('bad'); end if;
  return muni.take(v, r.course, p_kind, p_v);
end $$;

-- nine holes, signed. Once per round
create or replace function public.muni_card(p_token text, p_round uuid, p_card jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token); r muni.rounds; t int; o jsonb;
begin
  if v is null then return muni.err('login'); end if;
  if not muni.card_ok(p_card) or jsonb_array_length(p_card) <> 9 then return muni.err('bad'); end if;
  t := muni.total(p_card);
  select * into r from muni.rounds where id = p_round and player = v for update;
  -- nobody plays nine in under four minutes
  if r.id is null or r.done_at is not null or r.started_at > now() - interval '4 minutes' then return muni.err('bad'); end if;
  if t < (select cap from muni.marks where course = r.course and kind = 'low') then return muni.err('bad'); end if;
  update muni.rounds set done_at = now(), card = p_card, total = t where id = r.id;
  -- keep each player's ten best here
  delete from muni.rounds where id in (select id from muni.rounds where player = v and course = r.course and done_at is not null order by total, done_at offset 10);
  o := muni.take(v, r.course, 'low', t);
  return o || jsonb_build_object('pos', (select 1 + count(*) from (select min(total) b from muni.rounds where course = r.course and done_at is not null and player <> v group by player) q where q.b <= t));
end $$;

-- the board: every record, and the ten best players on one course. Anyone can read it
create or replace function public.muni_board(p_token text default null, p_course text default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v uuid := muni.who(p_token);
begin
  return jsonb_build_object('marks', muni.marks_of(v), 'course', p_course, 'top', case when p_course is not null then (
    select coalesce(jsonb_agg(jsonb_build_object('name', p.name, 'v', q.b, 'mine', coalesce(q.player = v, false)) order by q.b, q.at), '[]') from (
      select player, min(total) b, (array_agg(done_at order by total, done_at))[1] at from muni.rounds where course = p_course and done_at is not null group by player order by 2, 3 limit 10) q join muni.players p on p.id = q.player) end);
end $$;

-- who took what from you. Notes stay until your phone says it showed them
create or replace function public.muni_news(p_token text, p_seen bigint default 0) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := muni.who(p_token);
begin
  if me is null then return muni.err('login'); end if;
  delete from muni.news where player = me and id <= coalesce(p_seen, 0);
  return (select jsonb_build_object('news', coalesce(jsonb_agg(jsonb_build_object('id', id, 'course', course, 'kind', kind, 'was', was, 'v', q.v, 'by', by_name) order by id desc), '[]')) from (select * from muni.news where player = me order by id desc limit 12) q);
end $$;

revoke all on all functions in schema muni from public, anon, authenticated;
revoke all on function public.muni_round(text, text), public.muni_mark(text, uuid, text, int), public.muni_card(text, uuid, jsonb), public.muni_board(text, text), public.muni_news(text, bigint) from public, authenticated;
grant execute on function public.muni_round(text, text), public.muni_mark(text, uuid, text, int), public.muni_card(text, uuid, jsonb), public.muni_board(text, text), public.muni_news(text, bigint) to anon;
