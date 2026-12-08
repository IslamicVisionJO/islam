-- 027: rank only server-recorded results. Keep existing credit rows for audit; do not delete student data.
-- Requires 026. No new privileges for clients.
begin;
revoke all on function public.platform_credit_answers(text,jsonb) from public,anon,authenticated;
create or replace function public.platform_leaderboard() returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid; result jsonb;
begin
 u:=school_private.duel_identity();
 with credits as (
  select a.user_id,case when r.activity is null then 'challenges' else 'games' end,a.question_id
   from school_private.duel_answers a join school_private.duel_rooms r on r.id=a.room_id where r.status='completed' and a.correct
  union
  select w.user_id,'games',x->>'id' from school_private.wall_rounds w cross join lateral jsonb_array_elements(w.receipts) x where w.finished_at is not null and not w.hidden and x->>'correct'='true' and x->>'id' is not null
  union
  select m.user_id,'games',x->>'id' from school_private.million_sessions m cross join lateral jsonb_array_elements(m.receipts) x where m.status<>'active' and x->>'correct'='true' and x->>'id' is not null
  union
  select p.uid,'games','arcade:'||(r.deck->(a.key::int)->>'id') from school_private.arcade_players p join school_private.arcade_rooms r on r.id=p.room cross join lateral jsonb_each(p.answers) a where r.status='finished' and not p.left_room and a.value->>'correct'='true' and r.deck->(a.key::int)->>'id' is not null
 ), totals as (
  select user_id,count(*) filter(where category='games')*10 games,count(*) filter(where category='challenges')*10 challenges,count(*)*10 points from credits group by user_id
 ), ranked as (
  select *,row_number() over(order by points desc,user_id) as rank from totals
 )
 select jsonb_build_object('top',coalesce((select jsonb_agg(jsonb_build_object('rank',r.rank,'name',case when coalesce(p.display_name,'')='' or p.display_name like '%@%' then 'لاعب' else left(p.display_name,64) end,'games',r.games,'challenges',r.challenges,'points',r.points) order by r.rank) from ranked r left join public.student_profiles p on p.id=r.user_id where r.rank<=50),'[]'::jsonb),'me',coalesce((select jsonb_build_object('rank',rank,'games',games,'challenges',challenges,'points',points) from ranked where user_id=u),jsonb_build_object('rank',null,'games',0,'challenges',0,'points',0))) into result;
 return result;
end;$$;
revoke all on function public.platform_leaderboard() from public,anon,authenticated;
grant execute on function public.platform_leaderboard() to authenticated;
commit;
