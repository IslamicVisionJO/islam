begin;
create or replace function public.wall_match(
 p_action text, p_id uuid default null,p_code text default null,
 p_level text default 'medium',p_unit text default 'all',p_lesson text default 'all',
 p_move text default 'state',p_question text default null,p_option text default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid; t timestamptz; m school_private.wall_matches; a school_private.wall_rounds; b school_private.wall_rounds;
 qs jsonb; invite text; tries int; start_at timestamptz; state jsonb; speed numeric; other uuid;
begin
 u:=school_private.duel_identity();t:=clock_timestamp();
 if p_action is null or p_action not in ('create','join','state','play','leave') then raise exception 'wall_invalid_action'; end if;
 -- Only creation/joining need to serialize against another round started by this user.
 if p_action in ('create','join') then perform pg_advisory_xact_lock(hashtextextended(u::text,811));end if;
 perform school_private.wall_close_expired(u,t);
 if p_action='create' then
  if p_level is null or p_level not in ('easy','medium','hard') or p_unit is null or p_unit !~ '^(all|s1_all|(s1_)?u0[1-4])$'
   or p_lesson is null or (p_lesson<>'all' and not exists(select 1 from school_private.wall_lessons where id=p_lesson and (p_unit='all' or left(id,3)=p_unit)) and not exists(select 1 from school_private.arcade_bank where lesson=p_lesson and lesson like 's1%' and (p_unit='s1_all' or split_part(lesson,'_l',1)=p_unit)))
   then raise exception 'wall_invalid_scope';end if;
  if exists(select 1 from school_private.wall_matches where status in ('waiting','active') and u in (host_id,guest_id))
   then raise exception 'wall_match_already_open';end if;
  if exists(select 1 from school_private.wall_rounds where user_id=u and finished_at is null)
   then raise exception 'wall_solo_already_open';end if;
  if p_unit like 's1%' then
   select jsonb_agg(jsonb_build_object('id',id,'lesson_id',lesson,'difficulty',level,'prompt',question->>'prompt',
    'options',(select jsonb_agg(jsonb_build_object('id','o'||(n-1),'text',value) order by random()) from jsonb_array_elements_text(question->'options') with ordinality o(value,n)),
    'correct_id','o'||(question->>'correct'),'explanation',question->>'explanation','page',question->'pages'->0) order by priority,rnd) into qs
    from (select item.*,case when level=p_level then 0 else 1 end priority,random() rnd from school_private.arcade_bank item where enabled and lesson like 's1%'
    and (p_unit='s1_all' or split_part(lesson,'_l',1)=p_unit) and (p_lesson='all' or lesson=p_lesson) order by priority,rnd limit 20) q;
  else
  select jsonb_agg(jsonb_set(to_jsonb(q)-'enabled'-'priority'-'rnd','{options}',
   (select jsonb_agg(o order by random()) from jsonb_array_elements(q.options) o)) order by priority,rnd) into qs
   from (select w.*,case when difficulty=p_level then 0 when difficulty='medium' then 1 else 2 end priority,random() rnd
   from school_private.wall_questions w where enabled and (p_unit='all' or left(lesson_id,3)=p_unit)
   and (p_lesson='all' or lesson_id=p_lesson) order by priority,rnd limit 20) q;
  end if;
  if qs is null then raise exception 'wall_no_questions';end if;
  for tries in 1..5 loop
   invite:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
   insert into school_private.wall_matches(code,host_id,questions,level,unit_id,lesson_id)
    values(invite,u,qs,p_level,p_unit,p_lesson) on conflict(code) do nothing returning * into m;
   if found then exit;end if;
  end loop;
  if m.id is null then raise exception 'wall_invite_unavailable';end if;
 elsif p_action='join' then
  invite:=upper(btrim(coalesce(p_code,'')));
  if invite !~ '^[0-9A-F]{8}$' then raise exception 'wall_invalid_code';end if;
  if exists(select 1 from school_private.wall_matches where status in ('waiting','active') and u in (host_id,guest_id))
   then raise exception 'wall_match_already_open';end if;
  if exists(select 1 from school_private.wall_rounds where user_id=u and finished_at is null)
   then raise exception 'wall_solo_already_open';end if;
  select * into m from school_private.wall_matches where code=invite for update;
  if not found or m.status<>'waiting' or m.host_id=u or m.created_at<=clock_timestamp()-interval '10 minutes'
    then raise exception 'wall_invite_unavailable';end if;
  t:=clock_timestamp();start_at:=t+interval '3 seconds';
  speed:=case m.level when 'easy' then .034 when 'medium' then .046 else .06 end;
  insert into school_private.wall_rounds(user_id,questions,level,unit_id,lesson_id,speed,mark,match_id)
   select player,m.questions,m.level,m.unit_id,m.lesson_id,speed,start_at,m.id from unnest(array[m.host_id,u]) player;
  update school_private.wall_matches set guest_id=u,status='active',deadline=start_at+interval '90 seconds'
   where id=m.id returning * into m;
 else
  if p_id is null and p_action<>'state' then raise exception 'wall_round_required';end if;
  select * into m from school_private.wall_matches where u in (host_id,guest_id) and
   (id=p_id or p_id is null) order by created_at desc limit 1 for update;
  if not found then
   if p_id is null then return null;end if;
   raise exception 'wall_round_unavailable' using errcode='42501';
  end if;
 end if;
 t:=clock_timestamp();
 if m.status='active' and m.deadline<=t then
  perform school_private.wall_close_expired(u,t);
  select * into m from school_private.wall_matches where id=m.id;
 end if;
 if p_action='leave' then
  if m.status='waiting' then
   update school_private.wall_matches set status='cancelled',reason='cancelled' where id=m.id returning * into m;
  elsif m.status='active' then
   update school_private.wall_rounds set phase='finished',finished_at=t,reason='match-forfeit' where match_id=m.id and finished_at is null;
   update school_private.wall_matches set status='completed',reason='forfeit',
    winner_id=case when u=m.host_id then m.guest_id else m.host_id end where id=m.id returning * into m;
  end if;
 end if;
 if m.status='active' then
  if p_action='play' and (p_move is null or p_move not in ('state','answer','next')) then raise exception 'wall_invalid_action';end if;
  select * into a from school_private.wall_rounds where match_id=m.id and user_id=u;
  if a.finished_at is null then
   state:=school_private.wall_act(a.id,case when p_action='play' then p_move else 'state' end,p_question,p_option);
  end if;
  select * into a from school_private.wall_rounds where match_id=m.id and user_id=u;
  select * into b from school_private.wall_rounds where match_id=m.id and user_id<>u;
  if a.finished_at is not null and b.finished_at is not null then
   update school_private.wall_matches set status='completed',reason='played',
    winner_id=case when a.score>b.score then a.user_id when b.score>a.score then b.user_id end
    where id=m.id returning * into m;
  end if;
 end if;
 if m.guest_id is not null then
  select * into a from school_private.wall_rounds where match_id=m.id and user_id=u;
  select * into b from school_private.wall_rounds where match_id=m.id and user_id<>u;
  state:=school_private.wall_snapshot(a,clock_timestamp());
 end if;
 other:=case when u=m.host_id then m.guest_id else m.host_id end;
 return jsonb_build_object('id',m.id,'code',m.code,'status',m.status,'reason',m.reason,'deadline',m.deadline,
  'serverNow',clock_timestamp(),'winner',case when m.status<>'completed' then null when m.winner_id is null then 'tie' when m.winner_id=u then 'you' else 'opponent' end,
  'opponent',(select case when display_name like '%@%' then 'لاعب' else left(display_name,64) end from public.student_profiles where id=other),
  'opponentScore',coalesce(b.score,0),'opponentFinished',b.finished_at is not null,'round',state);
end;
$$;

commit;
