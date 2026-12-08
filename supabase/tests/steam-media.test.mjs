import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createDuelServer,ids} from '../../tests/helpers/duel-server.mjs';

test('STEAM media migration preserves legacy data and protects private video paths (local SQL fixture)',async()=>{
 const {db}=await createDuelServer({educationalFiles:['migrations/008_steam_achievements.sql']});
 const sql=await readFile(new URL('../migrations/025_steam_media.sql',import.meta.url),'utf8');
 const photo=(await readFile(new URL('../../tests/fixtures/steam-photo.jpg',import.meta.url))).toString('base64');
 const path=ids.admin+'/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.mp4';
 const call=async(role,user,query,params=[],commit=false)=>{
  await db.exec('begin; set local role '+role);
  try{
   await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(user?{sub:user}:{})]);
   const rows=(await db.query(query,params)).rows;
   await db.exec(commit?'commit':'rollback');return rows;
  }catch(error){await db.exec('rollback');throw error;}
 };
 const write=(user,q,params)=>call('authenticated',user,q,params,true);
 const save='select public.steam_save_media($1,$2,$3,$4,$5,$6,$7,$8,$9) as id';
 const args=[null,'وسائط الاختبار','وصف','2026-12-08','الفريق',false,JSON.stringify([photo]),JSON.stringify([{kind:'image',index:0},{kind:'video',path}]),0];
 try{
  const legacy=(await write(ids.admin,'select public.steam_save($1,$2,$3,$4,$5,$6,$7) as id',[null,'قديم','وصف',null,'',true,JSON.stringify([photo])]))[0].id;
  // Supabase Storage schema and RLS are simulated locally, not its HTTP object service.
  await db.exec("create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(bucket_id text,name text,primary key(bucket_id,name)); alter table storage.objects enable row level security; grant usage on schema storage to anon,authenticated; grant select on storage.objects to anon,authenticated; grant insert,delete on storage.objects to authenticated;");
  await db.exec(sql);
  const previous=(await call('anon',null,'select public.steam_list(false) as v'))[0].v;
  assert.equal(previous.find(r=>r.id===legacy).images[0],photo);
  assert.equal((await db.query("select public,file_size_limit from storage.buckets where id='steam-videos'")).rows[0].public,false);
  await assert.rejects(()=>write(ids.host,'insert into storage.objects values($1,$2)',['steam-videos',path]),{code:'42501'});
  await assert.rejects(()=>write(ids.host,save,args),{code:'42501'});
  await assert.rejects(()=>write(ids.admin,save,args),{code:'22023'});
  await write(ids.admin,'insert into storage.objects values($1,$2)',['steam-videos',path]);
  const id=(await write(ids.admin,save,args))[0].id;
  assert.equal((await call('anon',null,"select name from storage.objects where bucket_id='steam-videos'")).length,0);
  assert.equal((await call('authenticated',ids.host,"select name from storage.objects where bucket_id='steam-videos'")).length,0);
  assert.equal((await call('authenticated',ids.admin,"select name from storage.objects where bucket_id='steam-videos'")).length,1);
  await write(ids.admin,save,[id,...args.slice(1,5),true,...args.slice(6)]);
  assert.equal((await call('anon',null,"select name from storage.objects where bucket_id='steam-videos'")).length,1);
  assert.equal((await write(ids.admin,"delete from storage.objects where name=$1 returning name",[path])).length,0);
  await assert.rejects(()=>write(ids.host,save,[id,...args.slice(1)]),{code:'42501'});
  await assert.rejects(()=>write(ids.admin,save,[id,...args.slice(1,7),JSON.stringify([{kind:'image',index:0},{kind:'external',url:'javascript:alert(1)'}]),0]),{code:'22023'});
  await write(ids.admin,save,[id,...args.slice(1,5),true,JSON.stringify([photo]),JSON.stringify([{kind:'image',index:0}]),0]);
  assert.equal((await write(ids.admin,"delete from storage.objects where name=$1 returning name",[path])).length,1);
  await assert.rejects(()=>write(ids.host,'select public.steam_delete($1)',[id]),{code:'42501'});
  await write(ids.admin,'select public.steam_delete($1)',[id]);
  assert.equal((await call('anon',null,'select public.steam_list(false) as v'))[0].v.length,1);
 }finally{await db.close();}
});
