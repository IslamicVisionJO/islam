begin;
create or replace function public.game_standings(p_game integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 perform school_private.duel_identity();
 if p_game is null or p_game not between 0 and 13 then raise exception 'invalid_game';end if;
 with performances as (
  select (s->>'id')::uuid uid,(s->>'score')::integer points,r.result->>'winner_id'=s->>'id' won
  from school_private.duel_rooms r cross join lateral jsonb_array_elements(r.result->'scores') s
  where r.status='completed' and (r.activity->>'game')::integer=p_game and r.finished_at>=now()-interval '30 days'
  union all
  select w.user_id,w.score,m.winner_id=w.user_id
  from school_private.wall_matches m join school_private.wall_rounds w on w.match_id=m.id
  where p_game=13 and m.status='completed' and m.created_at>=now()-interval '30 days'
 ), ranking as (
  select uid,sum(points) points,count(*) matches,count(*) filter(where won) wins from performances
  group by uid order by wins desc,points desc,uid limit 50
 )
 select coalesce(jsonb_agg(jsonb_build_object('name',case when p.display_name like '%@%' then 'لاعب' else left(coalesce(p.display_name,'لاعب'),64) end,'points',r.points,'matches',r.matches,'wins',r.wins) order by wins desc,points desc,uid),'[]'::jsonb) into result from ranking r left join public.student_profiles p on p.id=r.uid;
 return result;
end;$$;
revoke all on function public.game_standings(integer) from public,anon;
grant execute on function public.game_standings(integer) to authenticated;
commit;
