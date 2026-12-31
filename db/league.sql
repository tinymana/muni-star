-- League night. Wednesday, five to nine in the evening in Mulligan, everybody plays the same nine and the pot gets split.
-- The night's number says when it is and which course, so nothing here has to be set up by hand. Run after cuts.sql. Safe to run again.
create table if not exists muni.league (
  week int not null,
  player uuid not null references muni.players on delete cascade,
  strokes smallint not null, -- what the handicap was worth that night
  card jsonb not null default '[]',
  at timestamptz not null default now(),
  done_at timestamptz,
  primary key (week, player)
);
create index if not exists league_player on muni.league (player);
alter table muni.league enable row level security;
-- night w starts on a Wednesday at five, Pacific standard time all year. Week 0 was in January 1970
create or replace function muni.night(p_week int) returns timestamptz language sql immutable set search_path = '' as $$ select to_timestamp((p_week::float8 * 168 + 169) * 3600) $$;

-- p_do: look (everybody's card for a night), in (tee off, once), card (hole by hole), table (the last eight nights)
create or replace function public.muni_league(p_token text default null, p_do text default 'look', p_week int default null, p_strokes int default null, p_card jsonb default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := muni.who(p_token); mine muni.league; t0 timestamptz; w int := floor((extract(epoch from now()) / 3600 - 169) / 168)::int;
begin
  if p_token is not null and p_token <> '' and me is null then return muni.err('login'); end if;
  if p_do in ('in', 'card') and me is null then return muni.err('login'); end if;
  if p_do in ('look', 'in', 'card') then
    if p_week is null or p_week not between w - 60 and w + 1 then return muni.err('bad'); end if;
    t0 := muni.night(p_week);
  end if;
  if p_do = 'in' then
    select * into mine from muni.league l where l.week = p_week and l.player = me;
    if mine.player is null then
      if now() < t0 or now() > t0 + interval '4 hours' then return muni.err('shut'); end if;
      if p_strokes is null or p_strokes not between -6 and 27 then return muni.err('bad'); end if;
      insert into muni.league (week, player, strokes) values (p_week, me, p_strokes) on conflict do nothing;
      return jsonb_build_object('ok', true, 'new', true);
    end if;
    return jsonb_build_object('ok', true, 'new', false, 'card', mine.card);
  end if;
  if p_do = 'card' then
    select * into mine from muni.league l where l.week = p_week and l.player = me for update;
    -- two hours to finish after the lights go out
    if mine.player is null or mine.done_at is not null or now() > t0 + interval '6 hours' then return muni.err('shut'); end if;
    if p_card is null or not muni.card_ok(p_card) or jsonb_array_length(p_card) < jsonb_array_length(mine.card)
      or exists (select 1 from jsonb_array_elements(mine.card) with ordinality o(e, i) where p_card -> (o.i - 1)::int is distinct from o.e) then return muni.err('bad'); end if;
    update muni.league l set card = p_card, done_at = case when jsonb_array_length(p_card) = 9 then now() end where l.week = p_week and l.player = me;
  end if;
  if p_do in ('look', 'card') then
    return jsonb_build_object('week', p_week, 'L', coalesce((select jsonb_agg(jsonb_build_object('name', q.name, 's', q.strokes, 'card', q.card, 'me', q.player = me)) from (
      select p.name, l.strokes, l.card, l.player from muni.league l join muni.players p on p.id = l.player where l.week = p_week
      order by (l.player = me) desc nulls last, jsonb_array_length(l.card) desc, muni.total(l.card) - l.strokes limit 200) q), '[]'::jsonb));
  end if;
  if p_do = 'table' then
    -- ten for winning the night, seven, five, three, and two for finishing
    return jsonb_build_object('L', coalesce((select jsonb_agg(jsonb_build_object('name', q.name, 'pts', q.pts, 'n', q.n, 'won', q.won, 'me', q.player = me) order by q.pts desc, q.n, q.name) from (
      select p.name, r.player, sum(case r.pos when 1 then 10 when 2 then 7 when 3 then 5 when 4 then 3 else 2 end) pts, count(*) n, count(*) filter (where r.pos = 1) won from (
        select l.player, rank() over (partition by l.week order by muni.total(l.card) - l.strokes, muni.total(l.card)) pos from muni.league l
        where l.done_at is not null and l.week > w - 9 and now() > muni.night(l.week) + interval '6 hours') r join muni.players p on p.id = r.player
      group by p.name, r.player order by pts desc limit 50) q), '[]'::jsonb));
  end if;
  return muni.err('bad');
end $$;
revoke all on function public.muni_league(text, text, int, int, jsonb) from public, authenticated;
revoke all on function muni.night(int) from public, anon, authenticated;
grant execute on function public.muni_league(text, text, int, int, jsonb) to anon;
