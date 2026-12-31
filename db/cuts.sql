-- The greens crew. Whoever works the early shift cuts tomorrow's holes, and tomorrow everybody plays them. One hole a green a day, first come.
-- Run after green.sql. Safe to run again.
create table if not exists muni.cuts (
  course text not null,
  day int not null,
  hole smallint not null check (hole between 0 and 8),
  x real not null,
  z real not null,
  player uuid not null references muni.players on delete cascade,
  n int not null default 0, -- golfers who have holed out in it, and the putts they took
  putts int not null default 0,
  seen boolean not null default false,
  at timestamptz not null default now(),
  primary key (course, day, hole)
);
create index if not exists cuts_player on muni.cuts (player, day);
alter table muni.cuts enable row level security;
-- which day it is in Mulligan, the way the game counts
create or replace function muni.day_no() returns int language sql stable set search_path = '' as $$ select floor((extract(epoch from now()) / 3600 - 8) / 24)::int $$;

-- p_do: get (the holes for a day), cut (one of tomorrow's), played (how many putts it took you, hole by hole), news (how yours went), seen
create or replace function public.muni_cut(p_token text default null, p_do text default 'get', p_course text default null, p_day int default null, p_hole int default null, p_x real default null, p_z real default null, p_arg jsonb default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := muni.who(p_token); d int := muni.day_no(); q record; k int;
begin
  if p_do in ('cut', 'news', 'seen') and me is null then return muni.err('login'); end if;
  if p_do in ('get', 'cut', 'played') and not exists (select 1 from muni.marks where course = p_course) then return muni.err('bad'); end if;
  if p_do = 'cut' then
    -- tomorrow only, a few a day, and only where nobody has been
    if p_day is null or p_day not between d and d + 2 or p_hole is null or p_hole not between 0 and 8 or p_x is null or p_z is null or not (abs(p_x) < 3000 and abs(p_z) < 3000) then return muni.err('bad'); end if;
    if (select count(*) from muni.cuts c where c.player = me and c.at > now() - interval '20 hours') >= 6 then return muni.err('enough'); end if;
    insert into muni.cuts (course, day, hole, x, z, player) values (p_course, p_day, p_hole, p_x, p_z, me) on conflict do nothing;
    get diagnostics k = row_count;
    if k = 0 then return muni.err('taken'); end if;
    delete from muni.cuts c where c.day < d - 30;
    return jsonb_build_object('ok', true);
  end if;
  if p_do = 'played' then
    if p_arg is null or jsonb_typeof(p_arg) <> 'array' or jsonb_array_length(p_arg) > 9 or p_day is null or p_day not between d - 1 and d + 1 then return muni.err('bad'); end if;
    for q in select e from jsonb_array_elements(p_arg) e loop
      if jsonb_typeof(q.e) = 'array' and jsonb_array_length(q.e) = 2 and jsonb_typeof(q.e -> 0) = 'number' and jsonb_typeof(q.e -> 1) = 'number' and (q.e ->> 1)::numeric between 0 and 6 then
        update muni.cuts c set n = c.n + 1, putts = c.putts + round((q.e ->> 1)::numeric)::int where c.course = p_course and c.day = p_day and c.hole = round((q.e ->> 0)::numeric)::int and c.n < 1000000 and c.player is distinct from me;
      end if;
    end loop;
    return jsonb_build_object('ok', true);
  end if;
  if p_do = 'news' then
    return jsonb_build_object('L', coalesce((select jsonb_agg(jsonb_build_object('course', x.course, 'day', x.day, 'holes', x.holes, 'n', x.n, 'putts', x.putts) order by x.day desc) from (
      select c.course, c.day, count(*) holes, sum(c.n) n, sum(c.putts) putts from muni.cuts c where c.player = me and c.day < d and not c.seen group by c.course, c.day having sum(c.n) > 0 order by c.day desc limit 3) x), '[]'::jsonb));
  end if;
  if p_do = 'seen' then
    update muni.cuts c set seen = true where c.player = me and c.day < d;
    return jsonb_build_object('ok', true);
  end if;
  if p_do = 'get' then
    if p_day is null or p_day not between d - 1 and d + 2 then return muni.err('bad'); end if;
    return jsonb_build_object('day', p_day, 'L', coalesce((select jsonb_agg(jsonb_build_object('h', c.hole, 'x', c.x, 'z', c.z, 'by', p.name, 'me', c.player = me) order by c.hole) from muni.cuts c join muni.players p on p.id = c.player where c.course = p_course and c.day = p_day), '[]'::jsonb));
  end if;
  return muni.err('bad');
end $$;
revoke all on function public.muni_cut(text, text, text, int, int, real, real, jsonb) from public, authenticated;
revoke all on function muni.day_no() from public, anon, authenticated;
grant execute on function public.muni_cut(text, text, text, int, int, real, real, jsonb) to anon;
