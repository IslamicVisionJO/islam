-- 027: rank only server-recorded results. Keep existing credit rows for audit; do not delete student data.
-- Requires 026. No new privileges for clients.
begin;
revoke all on function public.platform_credit_answers(text,jsonb) from public,anon,authenticated;

-- Ranked arcade knowledge rounds. No client scores, arbitrary question IDs or bulk answers.
create table if not exists school_private.platform_arcade_sessions(
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
 game int not null check(game between 0 and 2), unit_id text not null,lesson_id text not null,level text not null,
 created_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null,closed boolean not null default false
);
create index if not exists platform_arcade_sessions_owner on school_private.platform_arcade_sessions(user_id,created_at);
create table if not exists school_private.platform_arcade_attempts(
 id uuid primary key default gen_random_uuid(),session_id uuid not null references school_private.platform_arcade_sessions(id) on delete cascade,
 question_id text not null,prompt text not null,options jsonb not null,expected int not null check(expected between 0 and 3),
 issued_at timestamptz not null default clock_timestamp(),expires_at timestamptz not null,
 answered_at timestamptz,choice int,correct boolean,unique(session_id,question_id)
);
alter table school_private.platform_arcade_sessions enable row level security;
alter table school_private.platform_arcade_attempts enable row level security;
revoke all on school_private.platform_arcade_sessions,school_private.platform_arcade_attempts from public,anon,authenticated;

create or replace function public.platform_arcade_start(p_game int,p_unit text,p_lesson text,p_level text) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=school_private.duel_identity(); sid uuid; t timestamptz:=clock_timestamp();
begin
 if p_game is null or p_game not between 0 and 2 or p_unit is null or p_unit !~ '^(all|s1_all|(s1_)?u0[1-4])$'
 or p_lesson is null or p_lesson !~ '^(all|(s1_)?u0[1-4]_l0[1-7])$' or p_level is null or p_level not in ('easy','medium','hard')
 or (p_lesson<>'all' and not ((p_unit='all' and p_lesson not like 's1_%') or (p_unit='s1_all' and p_lesson like 's1_%') or split_part(p_lesson,'_l',1)=p_unit)) then raise exception 'invalid_arcade_scope' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,2701));
 if (select count(*) from school_private.platform_arcade_sessions where user_id=u and created_at>t-interval '1 hour')>=20 then raise exception 'ranked_round_limit' using errcode='22023';end if;
 if not exists(select 1 from school_private.arcade_bank b where b.enabled and b.level=p_level and (p_lesson='all' or b.lesson=p_lesson) and ((p_unit='all' and b.lesson not like 's1_%') or (p_unit='s1_all' and b.lesson like 's1_%') or split_part(b.lesson,'_l',1)=p_unit)) then raise exception 'no_ranked_questions' using errcode='22023';end if;
 update school_private.platform_arcade_sessions set closed=true where user_id=u and not closed;
 insert into school_private.platform_arcade_sessions(user_id,game,unit_id,lesson_id,level,expires_at) values(u,p_game,p_unit,p_lesson,p_level,t+interval '6 minutes') returning id into sid;
 return sid;
end;$$;
create or replace function public.platform_arcade_question(p_session uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=school_private.duel_identity(); s school_private.platform_arcade_sessions%rowtype; a school_private.platform_arcade_attempts%rowtype; q jsonb; qid text; target int; opts jsonb; t timestamptz:=clock_timestamp();
begin
 select * into s from school_private.platform_arcade_sessions where id=p_session and user_id=u for update;
 if not found then raise exception 'ranked_session_closed' using errcode='42501';end if;
 t:=clock_timestamp();if s.closed or s.expires_at<=t then raise exception 'ranked_session_closed' using errcode='42501';end if;
 update school_private.platform_arcade_attempts set answered_at=t,correct=false where session_id=s.id and answered_at is null and expires_at<=t;
 select * into a from school_private.platform_arcade_attempts where session_id=s.id and answered_at is null;
 if not found then
  if (select count(*) from school_private.platform_arcade_attempts where session_id=s.id)>=30 then return null;end if;
  select b.id,b.question into qid,q from school_private.arcade_bank b where b.enabled and b.level=s.level
   and (s.lesson_id='all' or b.lesson=s.lesson_id) and ((s.unit_id='all' and b.lesson not like 's1_%') or (s.unit_id='s1_all' and b.lesson like 's1_%') or split_part(b.lesson,'_l',1)=s.unit_id)
   and not exists(select 1 from school_private.platform_arcade_attempts a2 where a2.session_id=s.id and a2.question_id=b.id)
   and jsonb_typeof(b.question->'options')='array' and jsonb_array_length(b.question->'options')=4 and b.question->>'correct' in ('0','1','2','3')
   order by random() limit 1;
  if not found then return null;end if;
  target:=floor(random()*4)::int;
  select jsonb_agg(q->'options'->((pos-target+(q->>'correct')::int+4)%4) order by pos) into opts from generate_series(0,3) pos;
  insert into school_private.platform_arcade_attempts(session_id,question_id,prompt,options,expected,expires_at)
   values(s.id,qid,q->>'prompt',opts,target,least(s.expires_at,t+interval '20 seconds')) returning * into a;
 end if;
 return jsonb_build_object('token',a.id,'prompt',a.prompt,'options',a.options,'remainingMs',greatest(0,floor(extract(epoch from (a.expires_at-clock_timestamp()))*1000)));
end;$$;
create or replace function public.platform_arcade_answer(p_session uuid,p_token uuid,p_choice int) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=school_private.duel_identity(); s school_private.platform_arcade_sessions%rowtype; a school_private.platform_arcade_attempts%rowtype; t timestamptz:=clock_timestamp();
begin
 if p_choice is not null and p_choice not between 0 and 3 then raise exception 'invalid_arcade_choice' using errcode='22023';end if;
 select * into s from school_private.platform_arcade_sessions where id=p_session and user_id=u for update;
 if not found then raise exception 'ranked_session_closed' using errcode='42501';end if;
 t:=clock_timestamp();if s.closed or s.expires_at<=t then raise exception 'ranked_session_closed' using errcode='42501';end if;
 select * into a from school_private.platform_arcade_attempts where id=p_token and session_id=s.id for update;
 if not found then raise exception 'ranked_question_not_found' using errcode='42501';end if;
 if a.answered_at is null then
  update school_private.platform_arcade_attempts set answered_at=t,choice=p_choice,correct=coalesce(p_choice=a.expected and t<a.expires_at,false) where id=a.id returning * into a;
 elsif a.choice is distinct from p_choice then
  raise exception 'ranked_answer_locked' using errcode='22023';
 end if;
 return jsonb_build_object('correct',a.correct,'answer',a.options->>a.expected);
end;$$;
create or replace function public.platform_arcade_end(p_session uuid) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=school_private.duel_identity();
begin update school_private.platform_arcade_sessions set closed=true where id=p_session and user_id=u;end;$$;
revoke all on function public.platform_arcade_start(int,text,text,text),public.platform_arcade_question(uuid),public.platform_arcade_answer(uuid,uuid,int),public.platform_arcade_end(uuid) from public,anon,authenticated;
grant execute on function public.platform_arcade_start(int,text,text,text),public.platform_arcade_question(uuid),public.platform_arcade_answer(uuid,uuid,int),public.platform_arcade_end(uuid) to authenticated;

create or replace function public.platform_leaderboard() returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid; result jsonb;
begin
 u:=school_private.duel_identity();
 with credits(user_id,category,question_id) as (
  select a.user_id,case when r.activity is null then 'challenges' else 'games' end,a.question_id
   from school_private.duel_answers a join school_private.duel_rooms r on r.id=a.room_id where r.status='completed' and a.correct
  union
  select w.user_id,'games',x->>'id' from school_private.wall_rounds w cross join lateral jsonb_array_elements(w.receipts) x where w.finished_at is not null and not w.hidden and x->>'correct'='true' and x->>'id' is not null
  union
  select m.user_id,'games',x->>'id' from school_private.million_sessions m cross join lateral jsonb_array_elements(m.receipts) x where m.status<>'active' and x->>'correct'='true' and x->>'id' is not null
  union
  select p.uid,'games','arcade:'||(r.deck->(a.key::int)->>'id') from school_private.arcade_players p join school_private.arcade_rooms r on r.id=p.room cross join lateral jsonb_each(p.answers) a where r.status='finished' and not p.left_room and a.value->>'correct'='true' and r.deck->(a.key::int)->>'id' is not null
  union
  select s.user_id,'games','arcade:'||a.question_id from school_private.platform_arcade_attempts a join school_private.platform_arcade_sessions s on s.id=a.session_id where a.correct is true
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
