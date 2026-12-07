begin;
create or replace function public.educational_room(p_game int,p_unit text,p_lesson text,p_seconds int,p_level text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid;r uuid; qs jsonb:='[]';c text;display text;limit_n int; item jsonb;seq jsonb; i int:=0;
begin
 u:=school_private.duel_identity();
 if p_level is null or p_level not in ('all','easy','medium','hard') then raise exception 'invalid_activity_level';end if;
 if p_game is null or p_game not between 0 and 12 or p_seconds is null or p_seconds not between 15 and 1800 or p_unit is null or p_unit !~ '^(all|s1_all|(s1_)?u0[1-4])$' or p_lesson is null or p_lesson !~ '^(all|(s1_)?u0[1-4]_l[0-9]{2})$' or (p_lesson<>'all' and p_unit not in ('all','s1_all') and split_part(p_lesson,'_l',1)<>p_unit) then raise exception 'invalid_activity_settings' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(u::text,744));
 for r in select id from school_private.duel_rooms where (host_id=u or guest_id=u) and status in('waiting','active') order by created_at loop perform school_private.duel_settle(r);end loop;
 select id into r from school_private.duel_rooms where (host_id=u or guest_id=u) and status in('waiting','active') limit 1;
 if r is not null then return school_private.duel_snapshot(r,u);end if;
 if (select count(*) from school_private.duel_rooms where host_id=u and created_at>clock_timestamp()-interval '1 hour')>=20 then raise exception 'room_rate_limit' using errcode='22023';end if;
 limit_n:=case p_game when 0 then 15 when 2 then 5 when 5 then 12 when 9 then 5 else 8 end;
 for item in select data from (select data from (select * from school_private.educational_questions where p_unit not like 's1%' union all select * from school_private.first_activity_questions where p_unit like 's1%') scoped where game=p_game and (p_level='all' or data->>'difficulty'=p_level) and (p_unit in ('all','s1_all') or unit_id=p_unit) and(p_lesson='all' or lesson_id=p_lesson) order by random() limit limit_n) x order by case when p_game in(0,10) then case data->>'difficulty' when 'easy' then 1 when 'medium' then 2 else 3 end else 0 end loop
  if p_game=12 then
   select jsonb_agg(x->'id') into seq from (select x from jsonb_array_elements(item->'payload'->'left') x order by random() limit 2+i) a;
   item:=item||jsonb_build_object('sequence',seq);
  end if;
  qs:=qs||jsonb_build_array(item);i:=i+1;
 end loop;
 if i=0 or(p_game=2 and i<5) then raise exception 'activity_content_unavailable' using errcode='55000';end if;
 select display_name into display from public.student_profiles where id=u;
 loop
  c:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
  begin
   insert into school_private.duel_rooms(code,host_id,host_name,questions,activity) values(c,u,coalesce(display,'لاعب'),qs,jsonb_build_object('game',p_game,'unit',p_unit,'lesson',p_lesson,'seconds',p_seconds,'level',p_level)) returning id into r;exit;
  exception when unique_violation then null;end;
 end loop;
 return school_private.duel_snapshot(r,u);
end;$$;

revoke all on function public.educational_room(integer,text,text,integer,text) from public,anon;
grant execute on function public.educational_room(integer,text,text,integer,text) to authenticated;
create or replace function public.educational_duel_create(p_game int,p_unit text,p_lesson text,p_seconds int) returns jsonb
language sql security invoker set search_path='' as $$select public.educational_room(p_game,p_unit,p_lesson,p_seconds,'all')$$;
commit;
