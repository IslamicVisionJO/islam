-- Requires 003,004,005,006,011,014,025. Additive; no existing student data changes.
begin;
create table if not exists school_private.lesson_videos(
 id uuid primary key default gen_random_uuid(),lesson_id text not null check(lesson_id ~ '^(s1_)?u0[1-4]_l0[1-7]$'),
 title text not null check(char_length(title) between 1 and 120),path text not null unique,
 published boolean not null default false,created_at timestamptz not null default now()
);
alter table school_private.lesson_videos enable row level security;
revoke all on school_private.lesson_videos from public,anon,authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('lesson-videos','lesson-videos',false,20971520,array['video/mp4','video/webm'])
 on conflict(id) do update set public=false,file_size_limit=20971520,allowed_mime_types=excluded.allowed_mime_types;
create or replace function public.lesson_video_read(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select school_private.is_admin() or exists(select 1 from school_private.lesson_videos v where v.path=p_path and v.published)
$$;
create or replace function public.lesson_video_remove_allowed(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select school_private.is_admin() and not exists(select 1 from school_private.lesson_videos v where v.path=p_path)
$$;
revoke all on function public.lesson_video_read(text),public.lesson_video_remove_allowed(text) from public,anon,authenticated;
grant execute on function public.lesson_video_read(text) to anon,authenticated;
grant execute on function public.lesson_video_remove_allowed(text) to authenticated;
drop policy if exists lesson_video_select on storage.objects;
create policy lesson_video_select on storage.objects for select to anon,authenticated using(bucket_id='lesson-videos' and public.lesson_video_read(name));
drop policy if exists lesson_video_insert on storage.objects;
create policy lesson_video_insert on storage.objects for insert to authenticated with check(bucket_id='lesson-videos' and public.steam_video_admin() and split_part(name,'/',1)=auth.uid()::text and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm)$');
drop policy if exists lesson_video_delete on storage.objects;
create policy lesson_video_delete on storage.objects for delete to authenticated using(bucket_id='lesson-videos' and public.lesson_video_remove_allowed(name));
create or replace function public.lesson_video_list(p_manage boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if p_manage and not school_private.is_admin() then raise exception 'admin_required' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(v) order by v.created_at desc,v.id) from school_private.lesson_videos v where v.published or p_manage),'[]'::jsonb);
end;$$;
create or replace function public.lesson_video_save(p_id uuid,p_lesson text,p_title text,p_path text,p_published boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare saved uuid;
begin
 if not school_private.is_admin() then raise exception 'admin_required' using errcode='42501';end if;
 if p_lesson is null or p_lesson !~ '^(s1_)?u0[1-4]_l0[1-7]$' or p_title is null or char_length(btrim(p_title)) not between 1 and 120 or p_published is null then raise exception 'invalid_video' using errcode='22023';end if;
 if p_path is null or p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm)$' or not exists(select 1 from storage.objects where bucket_id='lesson-videos' and name=p_path) or (split_part(p_path,'/',1)<>auth.uid()::text and not exists(select 1 from school_private.lesson_videos where id=p_id and path=p_path)) then raise exception 'invalid_video_path' using errcode='22023';end if;
 if p_id is null then
 insert into school_private.lesson_videos(lesson_id,title,path,published) values(p_lesson,btrim(p_title),p_path,p_published) returning id into saved;
 else
 update school_private.lesson_videos set lesson_id=p_lesson,title=btrim(p_title),path=p_path,published=p_published where id=p_id returning id into saved;
 if not found then raise exception 'video_missing';end if;
 end if;
 return saved;
end;$$;
create or replace function public.lesson_video_delete(p_id uuid) returns text
language plpgsql security definer set search_path='' as $$
declare old_path text;
begin
 if not school_private.is_admin() then raise exception 'admin_required' using errcode='42501';end if;
 delete from school_private.lesson_videos where id=p_id returning path into old_path;
 return old_path;
end;$$;
revoke all on function public.lesson_video_list(boolean),public.lesson_video_save(uuid,text,text,text,boolean),public.lesson_video_delete(uuid) from public,anon,authenticated;
grant execute on function public.lesson_video_list(boolean) to anon,authenticated;
grant execute on function public.lesson_video_save(uuid,text,text,text,boolean),public.lesson_video_delete(uuid) to authenticated;

-- Knowledge points: ten points for each distinct correctly answered canonical question
-- per category. Never accept client totals, XP, coins, or physics scores.
create table if not exists school_private.platform_answer_credits(
 user_id uuid not null references auth.users(id) on delete cascade,
 category text not null check(category in ('games','challenges')),
 question_id text not null,created_at timestamptz not null default now(),
 primary key(user_id,category,question_id)
);
alter table school_private.platform_answer_credits enable row level security;
revoke all on school_private.platform_answer_credits from public,anon,authenticated;
create or replace function school_private.platform_correct(p_id text,p_response jsonb) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare q jsonb; a jsonb; expected jsonb;
begin
 if p_id is null or p_response is null then return false;end if;
 -- Arcade bank has numeric option indexes, represented by strings in the browser.
 select question into q from school_private.arcade_bank where id=p_id and enabled;
 if found then return coalesce(p_response=to_jsonb(q->>'correct'),false);end if;
 select data into q from school_private.educational_questions where id=p_id order by game limit 1;
 if found then
  a:=q->'answer';
  case q->>'type'
   when 'multiple_choice' then return coalesce(p_response=a->'option_id',false);
   when 'fill_blank' then return coalesce(p_response=a->'option_id',false);
   when 'true_false' then return coalesce(p_response=a->'value',false);
   when 'ordering' then return coalesce(p_response=a->'ordered_ids',false);
   when 'matching' then
    select jsonb_object_agg(x->>'left_id',x->'right_id') into expected from jsonb_array_elements(a->'pairs') x;
    return coalesce(p_response=expected,false);
   when 'multi_select' then
    return coalesce(jsonb_typeof(p_response)='array' and p_response @> (a->'option_ids') and (a->'option_ids') @> p_response and jsonb_array_length(p_response)=jsonb_array_length(a->'option_ids'),false);
   else return false;
  end case;
 end if;
 select question into q from school_private.duel_questions where id=p_id;
 if found then return coalesce(p_response=q->'correct_answer',false);end if;
 return false;
end;$$;
revoke all on function school_private.platform_correct(text,jsonb) from public,anon,authenticated;
create or replace function public.platform_credit_answers(p_category text,p_answers jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare u uuid; item jsonb; n int:=0; added int;
begin
 u:=school_private.duel_identity();
 if p_category not in ('games','challenges') or p_category is null or p_answers is null or jsonb_typeof(p_answers)<>'array' or jsonb_array_length(p_answers)>100 then raise exception 'invalid_credit' using errcode='22023';end if;
 for item in select value from jsonb_array_elements(p_answers) loop
  if jsonb_typeof(item)='object' and char_length(item->>'id') between 1 and 100 and octet_length(item::text)<=5000 and school_private.platform_correct(item->>'id',item->'response') then
   insert into school_private.platform_answer_credits(user_id,category,question_id) values(u,p_category,item->>'id') on conflict do nothing;
   get diagnostics added=row_count;n:=n+added;
  end if;
 end loop;
 return n*10;
end;$$;
create or replace function public.platform_leaderboard() returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid; result jsonb;
begin
 u:=school_private.duel_identity();
 with credits as (
  select user_id,category,question_id from school_private.platform_answer_credits
  union
  select a.user_id,case when r.activity is null then 'challenges' else 'games' end,a.question_id
   from school_private.duel_answers a join school_private.duel_rooms r on r.id=a.room_id where r.status='completed' and a.correct
  union
  select w.user_id,'games',x->>'id' from school_private.wall_rounds w cross join lateral jsonb_array_elements(w.receipts) x where w.finished_at is not null and not w.hidden and x->>'correct'='true' and x->>'id' is not null
  union
  select m.user_id,'games',x->>'id' from school_private.million_sessions m cross join lateral jsonb_array_elements(m.receipts) x where m.status<>'active' and x->>'correct'='true' and x->>'id' is not null
  union
  select p.uid,'games',r.deck->(a.key::int)->>'id' from school_private.arcade_players p join school_private.arcade_rooms r on r.id=p.room cross join lateral jsonb_each(p.answers) a where r.status='finished' and not p.left_room and a.value->>'correct'='true' and r.deck->(a.key::int)->>'id' is not null
 ), totals as (
  select user_id,count(*) filter(where category='games')*10 games,count(*) filter(where category='challenges')*10 challenges,count(*)*10 points from credits group by user_id
 ), ranked as (
  select *,row_number() over(order by points desc,user_id) as rank from totals
 )
 select jsonb_build_object('top',coalesce((select jsonb_agg(jsonb_build_object('rank',r.rank,'name',case when coalesce(p.display_name,'')='' or p.display_name like '%@%' then 'لاعب' else left(p.display_name,64) end,'games',r.games,'challenges',r.challenges,'points',r.points) order by r.rank) from ranked r left join public.student_profiles p on p.id=r.user_id where r.rank<=50),'[]'::jsonb),'me',coalesce((select jsonb_build_object('rank',rank,'games',games,'challenges',challenges,'points',points) from ranked where user_id=u),jsonb_build_object('rank',null,'games',0,'challenges',0,'points',0))) into result;
 return result;
end;$$;
revoke all on function public.platform_credit_answers(text,jsonb),public.platform_leaderboard() from public,anon,authenticated;
grant execute on function public.platform_credit_answers(text,jsonb),public.platform_leaderboard() to authenticated;
commit;
