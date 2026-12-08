import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createDuelServer,ids} from '../../tests/helpers/duel-server.mjs';

test('lesson video policies and platform credits: permissions, private drafts, real answer validation and deduplication',async()=>{
 const {db}=await createDuelServer({educationalFiles:['migrations/008_steam_achievements.sql']});
 const read=path=>readFile(new URL('../migrations/'+path,import.meta.url),'utf8');
 const call=async(role,user,q,params=[],commit=false)=>{
  await db.exec('begin;set local role '+role);
  try{await db.query("select set_config('request.jwt.claims',$1,true)",[JSON.stringify(user?{sub:user}:{})]);const rows=(await db.query(q,params)).rows;await db.exec(commit?'commit':'rollback');return rows;}catch(e){await db.exec('rollback');throw e;}
 };
 const write=(user,q,p=[])=>call('authenticated',user,q,p,true);
 try{
  // Emulated Storage metadata, with actual PostgreSQL RLS and RPC execution.
  await db.exec("create schema storage;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(bucket_id text,name text,primary key(bucket_id,name));alter table storage.objects enable row level security;grant usage on schema storage to anon,authenticated;grant select on storage.objects to anon,authenticated;grant insert,delete on storage.objects to authenticated;");
  await db.exec(await read('025_steam_media.sql'));
  // Minimal schemas for historical ranking sources. Production definitions come from earlier migrations.
  await db.exec("alter table school_private.duel_rooms add column activity jsonb;create table school_private.educational_questions(game int,id text,data jsonb);create table school_private.arcade_bank(id text,lesson text,level text,question jsonb,enabled boolean);create table school_private.wall_rounds(user_id uuid,receipts jsonb,finished_at timestamptz,hidden boolean);create table school_private.million_sessions(user_id uuid,receipts jsonb,status text);create table school_private.arcade_rooms(id uuid,deck jsonb,status text);create table school_private.arcade_players(uid uuid,room uuid,answers jsonb,left_room boolean);");
  await db.exec(await read('026_lesson_videos_platform_points.sql'));
  const path=ids.admin+'/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.mp4';
  const save='select public.lesson_video_save($1,$2,$3,$4,$5) as id';
  const args=[null,'s1_u01_l01','فيديو الدرس',path,false];
  await assert.rejects(()=>write(ids.host,"insert into storage.objects values('lesson-videos',$1)",[path]),{code:'42501'});
  await write(ids.admin,"insert into storage.objects values('lesson-videos',$1)",[path]);
  await assert.rejects(()=>write(ids.host,save,args),{code:'42501'});
  const id=(await write(ids.admin,save,args))[0].id;
  assert.equal((await call('anon',null,'select public.lesson_video_list(false) as rows'))[0].rows.length,0);
  assert.equal((await call('anon',null,"select * from storage.objects where bucket_id='lesson-videos'")).length,0);
  await assert.rejects(()=>call('authenticated',ids.host,'select public.lesson_video_list(true)'),{code:'42501'});
  await write(ids.admin,save,[id,...args.slice(1,4),true]);
  assert.equal((await call('anon',null,'select public.lesson_video_list(false) as rows'))[0].rows[0].title,'فيديو الدرس');
  assert.equal((await call('authenticated',ids.host,"select * from storage.objects where bucket_id='lesson-videos'")).length,1);
  assert.equal((await write(ids.admin,"delete from storage.objects where name=$1 returning name",[path])).length,0);
  await assert.rejects(()=>write(ids.host,'select public.lesson_video_delete($1)',[id]),{code:'42501'});
  await write(ids.admin,'select public.lesson_video_delete($1)',[id]);
  assert.equal((await write(ids.admin,"delete from storage.objects where name=$1 returning name",[path])).length,1);
  const q=(await db.query("select id,expected from school_private.platform_question_keys where kind='multiple_choice' order by id limit 1")).rows[0];
  assert.ok(q);
  const credit='select public.platform_credit_answers($1,$2::jsonb) as points';
  const right=JSON.stringify([{id:q.id,response:q.expected}]),wrong=JSON.stringify([{id:q.id,response:'fake',points:9999999}]);
  assert.equal((await write(ids.host,credit,['games',wrong]))[0].points,0);
  assert.equal((await write(ids.host,credit,['games',right]))[0].points,10);
  assert.equal((await write(ids.host,credit,['games',right]))[0].points,0);
  assert.equal((await write(ids.host,credit,['challenges',right]))[0].points,10);
  const board=(await call('authenticated',ids.host,'select public.platform_leaderboard() as result'))[0].result;
  assert.equal(board.me.points,20);assert.equal(board.me.rank,1);assert.equal(board.top[0].games,10);
  await assert.rejects(()=>call('anon',null,'select public.platform_leaderboard()'),{code:'42501'});
  await assert.rejects(()=>write(ids.host,'insert into school_private.platform_answer_credits values($1,$2,$3)',[ids.host,'games','cheat']),{code:'42501'});
  // Upgrade 027: existing direct credits remain stored but are excluded from ranking.
  await db.exec(await read('027_server_verified_ranking.sql'));
  await assert.rejects(()=>write(ids.host,credit,['games',right]),{code:'42501'});
  await assert.rejects(()=>call('anon',null,credit,['games',right]),{code:'42501'});
  assert.equal((await db.query('select count(*)::int as n from school_private.platform_answer_credits')).rows[0].n,2);
  assert.equal((await call('authenticated',ids.host,'select public.platform_leaderboard() as result'))[0].result.me.points,0);
  await db.query("insert into school_private.wall_rounds(user_id,receipts,finished_at,hidden) values($1,$2::jsonb,now(),false)",[ids.host,JSON.stringify([{id:'verified-wall-q',correct:true},{id:'wrong-wall-q',correct:false}])]);
  await db.query("insert into school_private.wall_rounds(user_id,receipts,finished_at,hidden) values($1,$2::jsonb,now(),false)",[ids.host,JSON.stringify([{id:'verified-wall-q',correct:true}])]);
  await db.query("insert into school_private.wall_rounds(user_id,receipts,finished_at,hidden) values($1,$2::jsonb,now(),true)",[ids.host,JSON.stringify([{id:'hidden-wall-q',correct:true}])]);
  const secureBoard=(await call('authenticated',ids.host,'select public.platform_leaderboard() as result'))[0].result;
  assert.equal(secureBoard.me.points,10);assert.equal(secureBoard.me.games,10);assert.equal(secureBoard.me.rank,1);
  assert.equal(secureBoard.top[0].points,10);
  const startRank='select public.platform_arcade_start($1,$2,$3,$4) as id';
  const questionRank='select public.platform_arcade_question($1) as q';
  const answerRank='select public.platform_arcade_answer($1,$2,$3) as receipt';
  const endRank='select public.platform_arcade_end($1)';
  for(let i=0;i<3;i++)await db.query("insert into school_private.arcade_bank values($1,'u01_l01','easy',$2::jsonb,true)",['arcade-test-'+i,JSON.stringify({prompt:'سؤال '+i,options:['صحيح','خطأ 1','خطأ 2','خطأ 3'],correct:0})]);
  await assert.rejects(()=>call('anon',null,startRank,[0,'all','all','easy']),{code:'42501'});
  const first=(await write(ids.host,startRank,[0,'u01','u01_l01','easy']))[0].id;
  await assert.rejects(()=>write(ids.guest,questionRank,[first]),{code:'42501'});
  const issued=(await write(ids.host,questionRank,[first]))[0].q;
  assert.ok(issued.token&&issued.options.length===4&&!('correct' in issued)&&!('expected' in issued)&&!('question_id' in issued));
  assert.equal((await write(ids.host,questionRank,[first]))[0].q.token,issued.token);
  const rightIndex=issued.options.indexOf('صحيح'),wrongIndex=(rightIndex+1)%4;
  await assert.rejects(()=>write(ids.guest,answerRank,[first,issued.token,rightIndex]),{code:'42501'});
  await assert.rejects(()=>write(ids.host,answerRank,[first,'00000000-0000-4000-8000-000000000000',rightIndex]),{code:'42501'});
  assert.equal((await write(ids.host,answerRank,[first,issued.token,wrongIndex]))[0].receipt.correct,false);
  await assert.rejects(()=>write(ids.host,answerRank,[first,issued.token,rightIndex]),{code:'22023'});
  const q2=(await write(ids.host,questionRank,[first]))[0].q;
  const i2=q2.options.indexOf('صحيح');
  assert.equal((await write(ids.host,answerRank,[first,q2.token,i2]))[0].receipt.correct,true);
  assert.equal((await write(ids.host,answerRank,[first,q2.token,i2]))[0].receipt.correct,true);
  assert.equal((await call('authenticated',ids.host,'select public.platform_leaderboard() as result'))[0].result.me.points,20);
  await write(ids.host,endRank,[first]);
  await assert.rejects(()=>write(ids.host,questionRank,[first]),{code:'42501'});
  for(const game of [1,2]){
   const session=(await write(ids.host,startRank,[game,'all','all','easy']))[0].id;
   const question=(await write(ids.host,questionRank,[session]))[0].q;
   await db.query("update school_private.platform_arcade_attempts set expires_at=now()-interval '1 second' where id=$1",[question.token]);
   assert.equal((await write(ids.host,answerRank,[session,question.token,question.options.indexOf('صحيح')]))[0].receipt.correct,false);
   await write(ids.host,endRank,[session]);
  }
  await assert.rejects(()=>write(ids.host,'select * from school_private.platform_arcade_attempts'),{code:'42501'});
  assert.equal((await call('authenticated',ids.host,'select public.platform_leaderboard() as result'))[0].result.me.points,20);
 }finally{await db.close();}
});
