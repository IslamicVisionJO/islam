-- Matching is opt-in. Private rooms cannot be found by the random matcher.
begin;
alter table school_private.duel_rooms add column if not exists match_pool text;
alter table school_private.wall_matches add column if not exists match_pool text;
create index if not exists duel_waiting_pool on school_private.duel_rooms(match_pool,created_at) where status='waiting' and match_pool is not null;
create index if not exists wall_waiting_pool on school_private.wall_matches(match_pool,created_at) where status='waiting' and match_pool is not null;

create or replace function public.game_matchmake(
 p_game integer,p_unit text,p_lesson text,p_seconds integer default 180,p_level text default 'all',p_previous uuid default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 player uuid:=school_private.duel_identity();
 pool text;
 invitation text;
 snapshot jsonb;
 duel school_private.duel_rooms;
 wall school_private.wall_matches;
begin
 if p_game is null or p_game not between 0 and 13 or p_unit is null or length(p_unit)>24 or p_lesson is null or length(p_lesson)>32 or p_seconds is null or p_seconds not between 15 and 1800 or p_level is null or p_level not in ('all','easy','medium','hard') or (p_game=13 and p_level='all') then raise exception 'invalid_activity_settings'; end if;
 if p_previous is not null then
  if p_game=13 then
   select * into strict wall from school_private.wall_matches where id=p_previous and status='completed' and player in(host_id,guest_id);
   p_unit:=wall.unit_id;p_lesson:=wall.lesson_id;p_level:=wall.level;
  else
   select * into strict duel from school_private.duel_rooms where id=p_previous and status='completed' and player in(host_id,guest_id) and activity is not null;
   p_game:=(duel.activity->>'game')::integer;p_unit:=duel.activity->>'unit';p_lesson:=duel.activity->>'lesson';p_seconds:=(duel.activity->>'seconds')::integer;p_level:=coalesce(duel.activity->>'level','all');
  end if;
 end if;
 pool:=case when p_previous is not null then 'rematch/'||p_previous::text else jsonb_build_array(p_game,p_unit,p_lesson,p_level,case when p_game=13 then 90 else p_seconds end)::text end;
 perform pg_advisory_xact_lock(hashtextextended(pool,1805));
 if p_game=13 then
  perform pg_advisory_xact_lock(hashtextextended(player::text,811));
  perform school_private.wall_close_expired(player,clock_timestamp());
  select * into wall from school_private.wall_matches where player in(host_id,guest_id) and status in('active','waiting') limit 1;
  if found then return public.wall_match('state',wall.id);end if;
  select code into invitation from school_private.wall_matches where match_pool=pool and host_id<>player and status='waiting' and guest_id is null and created_at>clock_timestamp()-interval '10 minutes' order by created_at limit 1 for update;
  if invitation is not null then return public.wall_match('join',p_code=>invitation);end if;
  snapshot:=public.wall_match('create',p_level=>p_level,p_unit=>p_unit,p_lesson=>p_lesson);
  update school_private.wall_matches set match_pool=pool where id=(snapshot->>'id')::uuid and host_id=player and status='waiting';
 else
  perform pg_advisory_xact_lock(hashtextextended(player::text,744));
  for duel in select * from school_private.duel_rooms where player in(host_id,guest_id) and status in('active','waiting') loop perform school_private.duel_settle(duel.id);end loop;
  select * into duel from school_private.duel_rooms where player in(host_id,guest_id) and status in('active','waiting') limit 1;
  if found then return school_private.duel_snapshot(duel.id,player);end if;
  select code into invitation from school_private.duel_rooms where match_pool=pool and host_id<>player and status='waiting' and guest_id is null and expires_at>clock_timestamp() order by created_at limit 1 for update;
  if invitation is not null then return public.duel_join(invitation);end if;
  if p_level='all' then snapshot:=public.educational_duel_create(p_game,p_unit,p_lesson,p_seconds);else snapshot:=public.educational_room(p_game,p_unit,p_lesson,p_seconds,p_level);end if;
  update school_private.duel_rooms set match_pool=pool where id=(snapshot->>'id')::uuid and host_id=player and status='waiting';
 end if;
 return snapshot;
end;$$;
revoke all on function public.game_matchmake(integer,text,text,integer,text,uuid) from public,anon;
grant execute on function public.game_matchmake(integer,text,text,integer,text,uuid) to authenticated;
create table if not exists school_private.practice_tickets(
 host uuid primary key references auth.users(id), guest uuid references auth.users(id),
 code uuid not null unique default gen_random_uuid(), pool text not null, expires timestamptz not null
);
alter table school_private.practice_tickets enable row level security;
revoke all on school_private.practice_tickets from public,anon,authenticated;
create index if not exists practice_waiting_pool on school_private.practice_tickets(pool,expires) where guest is null;
create or replace function public.practice_opponent(p_kind int,p_scope text,p_cancel uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=school_private.duel_identity(); k text; ticket school_private.practice_tickets;
begin
 if p_cancel is not null then
  delete from school_private.practice_tickets where code=p_cancel and u in(host,guest);
  return '{}'::jsonb;
 end if;
 if p_kind is null or p_kind not between 0 and 3 or p_scope is null or p_scope !~ '^[0-9a-f]{1,8}/(easy|medium|hard)$' then raise exception 'invalid_settings';end if;
 k:=p_kind::text||'/'||p_scope;
 perform pg_advisory_xact_lock(hashtextextended('arcade/practice/tickets',0));
 delete from school_private.practice_tickets where expires<=clock_timestamp();
 select * into ticket from school_private.practice_tickets where u in(host,guest) and pool=k;
 if not found then
  delete from school_private.practice_tickets where u in(host,guest);
  select * into ticket from school_private.practice_tickets where pool=k and guest is null order by expires limit 1 for update;
  if found then update school_private.practice_tickets set guest=u where host=ticket.host returning * into ticket;
  else insert into school_private.practice_tickets(host,pool,expires) values(u,k,clock_timestamp()+interval '2 minutes') returning * into ticket;end if;
 end if;
 return jsonb_build_object('code',replace(ticket.code::text,'-',''),'host',ticket.host=u);
end;$$;
revoke all on function public.practice_opponent(integer,text,uuid) from public,anon;
grant execute on function public.practice_opponent(integer,text,uuid) to authenticated;
alter table school_private.arcade_rooms add column if not exists previous_match uuid references school_private.arcade_rooms(id);
create index if not exists arcade_previous_waiting on school_private.arcade_rooms(previous_match) where previous_match is not null and status='waiting';
create or replace function public.arcade_rematch(p_previous uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=school_private.duel_identity(); prior school_private.arcade_rooms; next_room school_private.arcade_rooms; result jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('arcade-rooms',0));
 select r.* into strict prior from school_private.arcade_rooms r join school_private.arcade_players p on p.room=r.id where p.uid=u and r.id=p_previous and r.status='finished';
 select * into next_room from school_private.arcade_rooms where previous_match=p_previous and (status='waiting' and created_at>clock_timestamp()-interval '15 minutes' or status='playing' and deadline>clock_timestamp()) order by created_at desc limit 1;
 if found then
  if exists(select 1 from school_private.arcade_players where uid=u and room=next_room.id) then return public.arcade_room('state',jsonb_build_object('room',next_room.id));end if;
  result:=public.arcade_room('join',jsonb_build_object('code',next_room.code));
  if (result->>'id')::uuid<>next_room.id then raise exception 'already_in_room';end if;
 else
  if exists(select 1 from school_private.arcade_players p join school_private.arcade_rooms r on p.room=r.id where p.uid=u and not p.left_room and (r.status='waiting' and r.created_at>clock_timestamp()-interval '15 minutes' or r.status='playing' and r.deadline>clock_timestamp())) then raise exception 'already_in_room';end if;
  result:=public.arcade_room('create',jsonb_build_object('game',prior.game,'level',prior.level,'lessons',prior.lessons,'duration',prior.seconds,'capacity',prior.capacity,'mode',prior.mode));
  update school_private.arcade_rooms set previous_match=p_previous where id=(result->>'id')::uuid and owner_id=u;
 end if;
 return result;
end;$$;
revoke all on function public.arcade_rematch(uuid) from public,anon;
grant execute on function public.arcade_rematch(uuid) to authenticated;
-- A shared invitation code cannot add a new player to a requested rematch.
create or replace function school_private.check_game_rematch_player() returns trigger
language plpgsql security definer set search_path='' as $$
declare previous uuid;
begin
 if tg_table_name='arcade_players' then
  select previous_match into previous from school_private.arcade_rooms where id=new.room;
  if previous is not null and not exists(select 1 from school_private.arcade_players where room=previous and uid=new.uid) then raise exception 'not_previous_player';end if;
 elsif new.match_pool like 'rematch/%' and new.guest_id is not null then
  previous:=substring(new.match_pool from 9)::uuid;
  if tg_table_name='duel_rooms' then
   if not exists(select 1 from school_private.duel_rooms where id=previous and new.guest_id in(host_id,guest_id)) then raise exception 'not_previous_player';end if;
  else
   if not exists(select 1 from school_private.wall_matches where id=previous and new.guest_id in(host_id,guest_id)) then raise exception 'not_previous_player';end if;
  end if;
 end if;
 return new;
end;$$;
revoke all on function school_private.check_game_rematch_player() from public,anon,authenticated;
create or replace trigger restrict_arcade_rematch before insert on school_private.arcade_players for each row execute function school_private.check_game_rematch_player();
create or replace trigger restrict_activity_rematch before update of guest_id on school_private.duel_rooms for each row execute function school_private.check_game_rematch_player();
create or replace trigger restrict_wall_rematch before update of guest_id on school_private.wall_matches for each row execute function school_private.check_game_rematch_player();
commit;
