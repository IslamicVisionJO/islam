-- Public RPCs call this participant-only snapshot. Educational scores are sums of accepted server receipts.
-- Classic duels keep their original scoring disclosure until the final result.
begin;
create or replace function school_private.duel_snapshot(p_room_id uuid, p_uid uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare r school_private.duel_rooms%rowtype; h int; g int; hs int; gs int; own_count int; total int; metadata jsonb; receipts jsonb; q jsonb; players jsonb; me jsonb;
begin
  select * into r from school_private.duel_rooms where id = p_room_id;
  if not found or p_uid not in (r.host_id, coalesce(r.guest_id, r.host_id)) then
    raise exception 'room_not_found' using errcode = '42501';
  end if;
  select count(*)::int, count(*) filter(where correct)::int into h, hs from school_private.duel_answers where room_id = r.id and user_id = r.host_id;
  select count(*)::int, count(*) filter(where correct)::int into g, gs from school_private.duel_answers where room_id = r.id and user_id = r.guest_id;
  total:=jsonb_array_length(r.questions);
  if r.activity is not null then
   select count(*) filter(where (r.activity->>'game')::int<>2 or correct)::int,coalesce(sum(points),0)::int into h,hs from school_private.duel_answers where room_id=r.id and user_id=r.host_id;
   select count(*) filter(where (r.activity->>'game')::int<>2 or correct)::int,coalesce(sum(points),0)::int into g,gs from school_private.duel_answers where room_id=r.id and user_id=r.guest_id;
  end if;
  own_count := case when p_uid = r.host_id then h else g end;
  players := jsonb_build_array(jsonb_build_object('id',r.host_id,'name',r.host_name,'answered',h,'score',case when r.status = 'completed' or (r.status = 'active' and r.activity is not null) then hs else null end,'finished',h = total));
  if r.guest_id is not null then players := players || jsonb_build_array(jsonb_build_object('id',r.guest_id,'name',r.guest_name,'answered',g,'score',case when r.status = 'completed' or (r.status = 'active' and r.activity is not null) then gs else null end,'finished',g = total)); end if;
  select value into me from jsonb_array_elements(players) where value ->> 'id' = p_uid::text;
  if r.status = 'active' and clock_timestamp() >= r.started_at and own_count < total then
    q := r.questions -> own_count;
    -- Never return the answer key or explanation during the duel.
    q := jsonb_build_object('id',q -> 'id','prompt',q -> 'prompt','options',q -> 'options');
  end if;
  if r.activity is not null then
   select coalesce(jsonb_agg(jsonb_build_object('id',question_id,'response',response,'correct',correct,'points',points,'at',answered_at) order by answered_at),'[]') into receipts from school_private.duel_answers where room_id=r.id and user_id=p_uid;
   me:=me || jsonb_build_object('receipts',receipts,'finished',own_count>=total or exists(select 1 from school_private.educational_finishes where room_id=r.id and user_id=p_uid));
   metadata:=r.activity || jsonb_build_object('ids',(select jsonb_agg(x->'id') from jsonb_array_elements(r.questions) x),'terms',(select jsonb_agg(x->'term') from jsonb_array_elements(r.questions) x),'sequences',(select jsonb_agg(coalesce(x->'sequence','[]')) from jsonb_array_elements(r.questions) x));
  end if;
  return jsonb_build_object('id',r.id,'code',r.code,'status',r.status,'host_id',r.host_id,'guest_id',r.guest_id,
    'created_at',r.created_at,'expires_at',r.expires_at,'started_at',r.started_at,'deadline',r.deadline,
    'finished_at',r.finished_at,'server_now',clock_timestamp(),'question_count',total,'players',players,'me',me,'question',q,'result',r.result,'activity',metadata);
end;
$$;
create or replace function public.duel_join(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid; r school_private.duel_rooms%rowtype; other uuid; display text; starts timestamptz;
begin
  u := school_private.duel_identity();
  perform pg_advisory_xact_lock(hashtextextended(u::text,744));
  if p_code is null or upper(btrim(p_code)) !~ '^[A-F0-9]{10}$' then raise exception 'invalid_room_code' using errcode = '22023'; end if;
  select * into r from school_private.duel_rooms where code = upper(btrim(p_code)) for update;
  if not found then raise exception 'room_not_found' using errcode = '22023'; end if;
  if r.host_id = u then raise exception 'cannot_join_own_room' using errcode = '22023'; end if;
  if r.guest_id = u then perform school_private.duel_settle(r.id); return school_private.duel_snapshot(r.id,u); end if;
  perform school_private.duel_settle(r.id);
  select * into r from school_private.duel_rooms where id = r.id;
  if r.status <> 'waiting' or r.guest_id is not null then raise exception 'room_unavailable' using errcode = '22023'; end if;
  for other in select id from school_private.duel_rooms where (host_id = u or guest_id = u) and status in ('waiting','active') loop
    perform school_private.duel_settle(other);
  end loop;
  if exists(select 1 from school_private.duel_rooms where (host_id = u or guest_id = u) and status in ('waiting','active')) then raise exception 'already_in_room' using errcode = '22023'; end if;
  select display_name into display from public.student_profiles where id = u;
  starts := clock_timestamp() + interval '3 seconds';
  update school_private.duel_rooms set guest_id = u, guest_name = coalesce(display,'لاعب'), status = 'active',
    started_at = starts, deadline = starts + make_interval(secs=>coalesce((r.activity->>'seconds')::int,90)) where id = r.id;
  return school_private.duel_snapshot(r.id,u);
end;
$$;
create or replace function public.duel_answer(p_room_id uuid, p_question_id text, p_answer jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare u uuid; r school_private.duel_rooms%rowtype; count_own int; q jsonb; old jsonb;
begin
  u := school_private.duel_identity();
  select * into r from school_private.duel_rooms where id = p_room_id for update;
  if not found or u not in(r.host_id,coalesce(r.guest_id,r.host_id)) then raise exception 'room_not_found' using errcode = '42501'; end if;
  perform school_private.duel_settle(r.id);
  select * into r from school_private.duel_rooms where id = p_room_id;
  if r.status = 'active' and clock_timestamp() < r.started_at then
    raise exception 'round_not_started' using errcode = '22023';
  end if;
  if r.activity is not null then return school_private.educational_answer(r.id,u,p_question_id,p_answer); end if;
  -- A network retry of exactly the same submitted answer is idempotent.
  select response into old from school_private.duel_answers where room_id = r.id and user_id = u and question_id = p_question_id;
  if found then
    if old is distinct from p_answer then raise exception 'answer_already_submitted' using errcode = '22023'; end if;
    return school_private.duel_snapshot(r.id,u);
  end if;
  if r.status <> 'active' then return school_private.duel_snapshot(r.id,u); end if;
  select count(*)::int into count_own from school_private.duel_answers where room_id = r.id and user_id = u;
  q := r.questions -> count_own;
  if q is null or p_question_id is distinct from q ->> 'id' then raise exception 'question_out_of_order' using errcode = '22023'; end if;
  if p_answer is null or jsonb_typeof(p_answer) <> 'string' or not exists(select 1 from jsonb_array_elements(q -> 'options') x where x -> 'id' = p_answer) then
    raise exception 'invalid_answer' using errcode = '22023';
  end if;
  insert into school_private.duel_answers(room_id,user_id,question_id,response,correct) values(r.id,u,p_question_id,p_answer,p_answer = q -> 'correct_answer');
  if (select count(*) from school_private.duel_answers where room_id = r.id) = 10 then perform school_private.duel_finish(r.id,'answered'); end if;
  return school_private.duel_snapshot(r.id,u);
end;
$$;
commit;
