-- The group ahead of you can be golfers other people made. This hands the game a few of them: a name, some clothes and a handicap.
-- Run it after regulars.sql. Nothing written on a shirt is sent, and turning other golfers off on the home page takes yours out too.
create or replace function public.muni_out(p_token text default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare v uuid := muni.who(p_token);
begin
  return jsonb_build_object('L', (select coalesce(jsonb_agg(x.q), '[]'::jsonb) from (
    select jsonb_build_object('n', p.name, 'L', (p.data->'golfer'->'look') - 'back', 'h', p.data->'golfer'->'hc', 'mk', p.data->'golfer'->'marker') q
    from muni.players p
    where jsonb_typeof(p.data->'golfer'->'look') = 'object' and jsonb_typeof(p.data->'golfer'->'hc') = 'number' and p.data->>'town' is distinct from '0'
      and p.seen_at > now() - interval '45 days' and p.id is distinct from v
    order by random() limit 8) x));
end $$;
revoke all on function public.muni_out(text) from public, authenticated;
grant execute on function public.muni_out(text) to anon;
