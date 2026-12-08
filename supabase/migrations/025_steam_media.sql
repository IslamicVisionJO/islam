-- Add ordered media to existing achievements without rewriting any legacy images or student data.
-- Apply after 008 in the Supabase SQL editor. Storage remains private and uses the existing admin check.
begin;
alter table school_private.steam_achievements
 add column if not exists media jsonb not null default '[]'::jsonb,
 add column if not exists cover_index integer;
-- Older image-only clients may continue editing images; keep existing video references.
create or replace function school_private.steam_legacy_image_update() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.images is distinct from old.images then
  new.media:=coalesce((select jsonb_agg(m.value order by m.ordinality)
   from jsonb_array_elements(old.media) with ordinality m(value,ordinality)
   where m.value->>'kind'<>'image'),'[]'::jsonb)
   || coalesce((select jsonb_agg(jsonb_build_object('kind','image','index',i) order by i)
   from generate_series(0,jsonb_array_length(new.images)-1) i),'[]'::jsonb);
  if new.cover_index is not null and new.cover_index>=jsonb_array_length(new.images) then new.cover_index:=null; end if;
 end if;
 return new;
end;
$$;
revoke all on function school_private.steam_legacy_image_update() from public,anon,authenticated;
drop trigger if exists steam_legacy_image_update on school_private.steam_achievements;
create trigger steam_legacy_image_update before update of images on school_private.steam_achievements
 for each row execute function school_private.steam_legacy_image_update();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('steam-videos','steam-videos',false,20971520,array['video/mp4','video/webm'])
 on conflict (id) do update set public=false,file_size_limit=20971520,allowed_mime_types=excluded.allowed_mime_types;

create or replace function public.steam_media_status() returns boolean
language sql stable set search_path='' as $$select true$$;
create or replace function public.steam_video_admin() returns boolean
language sql stable security definer set search_path='' as $$select school_private.is_admin()$$;
create or replace function public.steam_video_read(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select school_private.is_admin() or exists (
  select 1 from school_private.steam_achievements a
   where a.published and a.media @> jsonb_build_array(jsonb_build_object('kind','video','path',p_path))
 )
$$;
create or replace function public.steam_video_can_delete(p_path text) returns boolean
language sql stable security definer set search_path='' as $$
 select school_private.is_admin() and not exists (
  select 1 from school_private.steam_achievements a
   where a.media @> jsonb_build_array(jsonb_build_object('kind','video','path',p_path))
 )
$$;
revoke all on function public.steam_media_status(),public.steam_video_admin(),public.steam_video_read(text),public.steam_video_can_delete(text) from public,anon,authenticated;
grant execute on function public.steam_media_status(),public.steam_video_read(text) to anon,authenticated;
grant execute on function public.steam_video_admin(),public.steam_video_can_delete(text) to authenticated;

drop policy if exists steam_video_select on storage.objects;
create policy steam_video_select on storage.objects for select to anon,authenticated
 using (bucket_id='steam-videos' and public.steam_video_read(name));
drop policy if exists steam_video_insert on storage.objects;
create policy steam_video_insert on storage.objects for insert to authenticated
 with check (bucket_id='steam-videos' and public.steam_video_admin()
  and split_part(name,'/',1)=auth.uid()::text
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm)$');
drop policy if exists steam_video_delete on storage.objects;
create policy steam_video_delete on storage.objects for delete to authenticated
 using (bucket_id='steam-videos' and public.steam_video_can_delete(name));

create or replace function public.steam_save_media(
 p_id uuid,p_title text,p_description text,p_date date,p_team text,p_published boolean,
 p_images jsonb,p_media jsonb,p_cover integer
) returns uuid language plpgsql security definer set search_path='' as $$
declare
 item jsonb; idx integer; image_count integer; seen integer[]:='{}';
 path_value text; seen_paths text[]:='{}'; saved uuid; video_count integer:=0; external_count integer:=0;
begin
 if not school_private.is_admin() then raise exception 'steam_admin_required' using errcode='42501'; end if;
 if p_images is null or jsonb_typeof(p_images)<>'array' or p_media is null or jsonb_typeof(p_media)<>'array' then
  raise exception 'steam_invalid_media' using errcode='22023';
 end if;
 image_count:=jsonb_array_length(p_images);
 if image_count>5 or jsonb_array_length(p_media)>15
  or (p_cover is not null and (p_cover<0 or p_cover>=image_count)) then
  raise exception 'steam_invalid_media' using errcode='22023';
 end if;
 -- Serialize edits to prevent a concurrent save from reusing a video path.
 lock table school_private.steam_achievements in share row exclusive mode;
 for item in select value from jsonb_array_elements(p_media) loop
  if jsonb_typeof(item)<>'object' then raise exception 'steam_invalid_media' using errcode='22023'; end if;
  case item->>'kind'
  when 'image' then
   if coalesce(item->>'index','') !~ '^[0-4]$' then raise exception 'steam_invalid_media' using errcode='22023'; end if;
   idx:=(item->>'index')::integer;
   if idx>=image_count or idx=any(seen) then raise exception 'steam_invalid_media' using errcode='22023'; end if;
   seen:=array_append(seen,idx);
  when 'video' then
   video_count:=video_count+1;
   path_value:=item->>'path';
   if path_value is null or path_value !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|webm)$'
      or path_value=any(seen_paths) or video_count>5
      or not exists(select 1 from storage.objects o where o.bucket_id='steam-videos' and o.name=path_value)
      or exists(select 1 from school_private.steam_achievements a where a.id is distinct from p_id and a.media @> jsonb_build_array(jsonb_build_object('kind','video','path',path_value)))
      or (split_part(path_value,'/',1)<>auth.uid()::text and not exists(
          select 1 from school_private.steam_achievements a where a.id=p_id and a.media @> jsonb_build_array(jsonb_build_object('kind','video','path',path_value))
      )) then raise exception 'steam_invalid_video' using errcode='22023'; end if;
   seen_paths:=array_append(seen_paths,path_value);
  when 'external' then
   external_count:=external_count+1;
   if external_count>5 or coalesce(item->>'url','') !~ '^https://(www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}|vimeo\.com/[0-9]{1,15})$' then
    raise exception 'steam_invalid_video_link' using errcode='22023';
   end if;
  else raise exception 'steam_invalid_media' using errcode='22023';
  end case;
 end loop;
 if cardinality(seen)<>image_count then raise exception 'steam_invalid_media' using errcode='22023'; end if;
 saved:=public.steam_save(p_id,p_title,p_description,p_date,p_team,p_published,p_images);
 update school_private.steam_achievements set media=p_media,cover_index=p_cover where id=saved;
 return saved;
end;
$$;
revoke all on function public.steam_save_media(uuid,text,text,date,text,boolean,jsonb,jsonb,integer) from public,anon,authenticated;
grant execute on function public.steam_save_media(uuid,text,text,date,text,boolean,jsonb,jsonb,integer) to authenticated;
commit;
