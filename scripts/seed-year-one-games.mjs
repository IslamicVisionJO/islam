import {readFile,writeFile} from 'node:fs/promises';
import vm from 'node:vm';
const adapt=vm.runInNewContext(await readFile('src/year-one-game-content.js','utf8')+';yearOneGameContent');
const {questions}=JSON.parse(await readFile('public/arcade/bank.json'));
const rows=adapt(questions);
if(!Array.from({length:13},(_,game)=>rows.some(r=>r.game===game)).every(Boolean))throw Error('Missing game content');
const sql=["begin;","create table if not exists school_private.first_activity_questions (like school_private.educational_questions including all);","alter table school_private.first_activity_questions enable row level security;","revoke all on school_private.first_activity_questions from public,anon,authenticated;"];
for(let i=0;i<rows.length;i+=30){
 const chunk=JSON.stringify(rows.slice(i,i+30));if(chunk.includes('$cards$'))throw Error('Invalid delimiter');
 sql.push("insert into school_private.first_activity_questions(game,id,unit_id,lesson_id,data) select (x->>'game')::int,c->>'id',c->>'unit_id',c->>'lesson_id',c from jsonb_array_elements($cards$"+chunk+"$cards$::jsonb) x cross join lateral (select x->'card' as c) q on conflict(game,id) do update set data=excluded.data;");
}
sql.push("commit;");
await writeFile('supabase/migrations/020_first_activity_content.sql',sql.join('\n')+'\n');
