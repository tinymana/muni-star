-- Ghosts. The nine you just played, shot by shot, kept so that somebody else can play it with you. Your best and your latest on every course.
-- Nothing in here touches the boards. Run after locker.sql. Safe to run again.
create table if not exists muni.ghosts (
  id bigint generated always as identity primary key,
  player uuid not null references muni.players on delete cascade,
  course text not null,
  kind text not null check (kind in ('best', 'last')),
  total int not null,
  tape jsonb not null,
  kit jsonb not null,
  at timestamptz not null default now(),
  unique (player, course, kind)
);
create index if not exists ghosts_course on muni.ghosts (course, total);
-- how it went, the last time and all told. runner is whoever played, owner is whose ghost it was
create table if not exists muni.ghost_runs (
  owner uuid not null references muni.players on delete cascade,
  runner uuid not null references muni.players on delete cascade,
  course text not null,
  was int not null,
  v int not null,
  how text not null check (how in ('won', 'lost', 'tied')),
  won int not null default 0,
  lost int not null default 0,
  seen boolean not null default false,
  at timestamptz not null default now(),
  primary key (owner, runner, course)
);
create index if not exists ghost_runs_runner on muni.ghost_runs (runner);
alter table muni.ghosts enable row level security;
alter table muni.ghost_runs enable row level security;

-- p_do: put (a nine you just finished), list (who you can play here), of (everything one person has), get (the whole thing),
-- ran (how it went), news (who has been playing yours), seen (thank you, I read it)
create or replace function public.muni_ghost(p_token text default null, p_do text default 'list', p_name text default null, p_course text default null, p_kind text default null, p_tape jsonb default null, p_kit jsonb default null, p_v int default null, p_was int default null, p_at timestamptz default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := muni.who(p_token); them uuid; nm text; t int; g muni.ghosts; mycrew bigint; best boolean;
begin
  if p_token is not null and p_token <> '' and me is null then return muni.err('login'); end if;
  if p_do in ('put', 'ran', 'news', 'seen') and me is null then return muni.err('login'); end if;
  if p_do in ('put', 'list', 'get', 'ran') and not exists (select 1 from muni.marks where course = p_course) then return muni.err('bad'); end if;
  if p_do = 'put' then
    if p_tape is null or jsonb_typeof(p_tape) <> 'object' or octet_length(p_tape::text) > 26000 or jsonb_typeof(p_tape -> 's') is distinct from 'array' or jsonb_array_length(p_tape -> 's') <> 9
      or p_kit is null or jsonb_typeof(p_kit) <> 'object' or octet_length(p_kit::text) > 4000 or not coalesce(muni.setup_ok(p_tape -> 'u'), false) then return muni.err('bad'); end if;
    if p_tape -> 'me' is null or not muni.card_ok(p_tape -> 'me') or jsonb_array_length(p_tape -> 'me') <> 9 then return muni.err('bad'); end if;
    t := muni.total(p_tape -> 'me');
    if t < (select cap from muni.marks where course = p_course and kind = 'low') then return muni.err('bad'); end if;
    -- nobody plays nine that fast
    if exists (select 1 from muni.ghosts x where x.player = me and x.kind = 'last' and x.at > now() - interval '2 minutes') then return muni.err('bad'); end if;
    insert into muni.ghosts as x (player, course, kind, total, tape, kit) values (me, p_course, 'last', t, p_tape, p_kit)
      on conflict (player, course, kind) do update set total = excluded.total, tape = excluded.tape, kit = excluded.kit, at = now();
    insert into muni.ghosts as x (player, course, kind, total, tape, kit) values (me, p_course, 'best', t, p_tape, p_kit)
      on conflict (player, course, kind) do update set total = excluded.total, tape = excluded.tape, kit = excluded.kit, at = now() where x.total > excluded.total;
    get diagnostics t = row_count;
    return jsonb_build_object('ok', true, 'best', t > 0);
  end if;
  if p_do = 'list' then
    select crew into mycrew from muni.crew_players where player = me;
    return jsonb_build_object('list', coalesce((select jsonb_agg(jsonb_build_object('name', q.name, 'v', q.total, 'at', q.at, 'hcp', q.hcp, 'crew', q.crew, 'rec', q.rec, 'how', q.how, 'back', q.back) order by q.rank, q.total, q.at) from (
      select p.name, x.total, x.at, x.kit -> 'hcp' hcp, coalesce(c.crew = mycrew, false) crew, coalesce(m.player = x.player and m.v = x.total, false) rec, r.how, b.how back,
        case when r.how is not null or b.how is not null then 0 when c.crew = mycrew then 1 when m.player = x.player and m.v = x.total then 2 else 3 end rank
      from muni.ghosts x join muni.players p on p.id = x.player
        left join muni.crew_players c on c.player = x.player
        left join muni.marks m on m.course = x.course and m.kind = 'low'
        left join muni.ghost_runs r on r.owner = x.player and r.runner = me and r.course = x.course
        left join muni.ghost_runs b on b.owner = me and b.runner = x.player and b.course = x.course
      where x.course = p_course and x.kind = 'best' and x.player is distinct from me
      order by rank, x.total, x.at limit 14) q), '[]'::jsonb));
  end if;
  if p_do = 'news' then
    return jsonb_build_object('news', coalesce((select jsonb_agg(jsonb_build_object('name', q.name, 'course', q.course, 'was', q.was, 'v', q.v, 'how', q.how, 'at', q.at) order by q.at desc) from (
      select p.name, r.course, r.was, r.v, r.how, r.at from muni.ghost_runs r join muni.players p on p.id = r.runner where r.owner = me and not r.seen order by r.at desc limit 10) q), '[]'::jsonb));
  end if;
  if p_do = 'seen' then
    update muni.ghost_runs r set seen = true where r.owner = me and r.at <= coalesce(p_at, now());
    return jsonb_build_object('ok', true);
  end if;
  select p.id, p.name into them, nm from muni.players p where lower(p.name) = lower(trim(coalesce(p_name, '')));
  if them is null then return muni.err('nobody'); end if;
  if p_do = 'of' then
    return jsonb_build_object('name', nm, 'list', coalesce((select jsonb_agg(jsonb_build_object('course', x.course, 'kind', x.kind, 'v', x.total, 'at', x.at) order by x.at desc) from muni.ghosts x where x.player = them), '[]'::jsonb));
  end if;
  if p_do = 'get' then
    select * into g from muni.ghosts x where x.player = them and x.course = p_course order by (x.kind = coalesce(p_kind, 'best')) desc limit 1;
    if g.id is null then return muni.err('noghost'); end if;
    return jsonb_build_object('name', nm, 'course', g.course, 'kind', g.kind, 'v', g.total, 'at', g.at, 'tape', g.tape, 'kit', g.kit,
      'other', (select jsonb_build_object('kind', x.kind, 'v', x.total) from muni.ghosts x where x.player = them and x.course = p_course and x.kind <> g.kind and x.at <> g.at),
      'won', coalesce((select r.won from muni.ghost_runs r where r.owner = them and r.runner = me and r.course = p_course), 0) + coalesce((select r.lost from muni.ghost_runs r where r.owner = me and r.runner = them and r.course = p_course), 0),
      'lost', coalesce((select r.lost from muni.ghost_runs r where r.owner = them and r.runner = me and r.course = p_course), 0) + coalesce((select r.won from muni.ghost_runs r where r.owner = me and r.runner = them and r.course = p_course), 0));
  end if;
  if p_do = 'ran' then
    if them = me then return jsonb_build_object('ok', true); end if;
    if p_kind is null or p_kind not in ('won', 'lost', 'tied') or p_v is null or p_was is null or p_v not between 9 and 126 or p_was not between 9 and 126
      or not exists (select 1 from muni.ghosts x where x.player = them and x.course = p_course) then return muni.err('bad'); end if;
    insert into muni.ghost_runs as r (owner, runner, course, was, v, how, won, lost) values (them, me, p_course, p_was, p_v, p_kind, (p_kind = 'won')::int, (p_kind = 'lost')::int)
      on conflict (owner, runner, course) do update set was = excluded.was, v = excluded.v, how = excluded.how, won = r.won + excluded.won, lost = r.lost + excluded.lost, seen = false, at = now()
      where r.at < now() - interval '2 minutes';
    return jsonb_build_object('ok', true);
  end if;
  return muni.err('bad');
end $$;
revoke all on function public.muni_ghost(text, text, text, text, text, jsonb, jsonb, int, int, timestamptz) from public, authenticated;
grant execute on function public.muni_ghost(text, text, text, text, text, jsonb, jsonb, int, int, timestamptz) to anon;
