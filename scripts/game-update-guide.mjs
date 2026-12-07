import {readFile,readdir,writeFile} from 'node:fs/promises';
import path from 'node:path';

export async function writeGameUpdateGuide(root){
 const directory=path.join(root,'supabase/migrations');
 const files=(await readdir(directory)).filter(f=>/^0(18|19|20|21|22|23)_.*\.sql$/.test(f)).sort();
 const steps=[];
 for(const name of files){
  const sql=await readFile(path.join(directory,name),'utf8');
  if(Buffer.byteLength(sql)<60000){steps.push({name,sql});continue;}
  // The two data-only migrations have one complete INSERT per line.
  const statements=sql.trim().split('\n').filter(s=>s!=='begin;'&&s!=='commit;');
  let batch=[];
  const flush=()=>{if(batch.length)steps.push({name,sql:['begin;',...batch,'commit;'].join('\n')});batch=[];};
  for(const statement of statements){
   if(!statement.trimEnd().endsWith(';'))throw Error('Expected a complete seed statement: '+name);
   if(Buffer.byteLength([...batch,statement].join('\n'))>59000)flush();
   batch.push(statement);
  }
  flush();
 }
 if(steps.some(s=>Buffer.byteLength(s.sql)>60000))throw Error('SQL Editor part too large');
 const html=`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>تفعيل تحديث الألعاب</title><style>body{max-width:50rem;margin:3rem auto;padding:1rem;font:18px/1.7 system-ui;background:#102631;color:#f4f2e7}button,select,textarea{font:inherit;padding:.6rem;margin:.35rem}textarea{width:95%;font:14px monospace}a{color:#97e7dc}</style><h1>تفعيل تحديث الألعاب</h1><p>لإدارة المشروع بعد تطبيق الترحيل 017. افتح محرّر SQL في مشروع Supabase الحالي. انسخ كل جزء بالترتيب وشغّله، وانتقل إلى التالي بعد ظهور Success.</p><a href="https://supabase.com/dashboard/project/havrclbzugenqxbarjkl/sql/new" target="_blank" rel="noopener">فتح محرّر SQL</a><p><label>الجزء <select id="part"></select></label><button id="copy">نسخ SQL</button><output id="status"></output></p><textarea id="sql" dir="ltr" rows="14" readonly aria-label="SQL"></textarea><script type="application/json" id="steps">${JSON.stringify(steps).replace(/</g,'\\u003c')}</script><script>const steps=JSON.parse(document.querySelector('#steps').textContent),part=document.querySelector('#part'),sql=document.querySelector('#sql'),status=document.querySelector('#status');steps.forEach((x,i)=>part.add(new Option((i+1)+' / '+steps.length+' · '+x.name,i)));part.onchange=()=>{sql.value=steps[part.value].sql;status.textContent=''};part.onchange();document.querySelector('#copy').onclick=async()=>{try{await navigator.clipboard.writeText(sql.value);status.textContent='نُسخ الجزء المحدد'}catch{sql.select();status.textContent='انسخ النص المحدد يدويًا'}}</script></html>`;
 await writeFile(path.join(root,'dist/setup-game-update.html'),html);
}
