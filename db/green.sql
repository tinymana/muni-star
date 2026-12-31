-- Who is on the practice green right now, so the clubhouse can tell you before you walk over. A name, a course, and when they last said so.
-- Run after ghost.sql. Safe to run again.
create table if not exists muni.green (
  player uuid primary key references muni.players on delete cascade,
  course text not null,
  at timestamptz not null default now()
);
create index if not exists green_at on muni.green (at);
alter table muni.green enable row level security;

-- p_on true: I am here. false: I have left. Nothing: just looking. You get everybody else either way
create or replace function public.muni_green(p_token text default null, p_course text default null, p_on boolean default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := muni.who(p_token);
begin
  if p_on is not null then
    if me is null then return muni.err('login'); end if;
    if p_on then
      if not exists (select 1 from muni.marks where course = p_course) then return muni.err('bad'); end if;
      insert into muni.green as g (player, course) values (me, p_course) on conflict (player) do update set course = excluded.course, at = now();
      delete from muni.green where at < now() - interval '1 day';
    else
      delete from muni.green where player = me;
    end if;
  end if;
  return jsonb_build_object('L', coalesce((select jsonb_agg(jsonb_build_object('c', x.course, 'n', x.n, 'who', x.who) order by x.n desc, x.course) from (
    select g.course, count(*) n, (array_agg(p.name order by g.at desc))[1:3] who
    from muni.green g join muni.players p on p.id = g.player
    where g.at > now() - interval '100 seconds' and g.player is distinct from me
    group by g.course) x), '[]'::jsonb));
end $$;
revoke all on function public.muni_green(text, text, boolean) from public, authenticated;
grant execute on function public.muni_green(text, text, boolean) to anon;
