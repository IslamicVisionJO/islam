// Public service health only. The publishable key is already served by Pages.
import {readFile} from 'node:fs/promises';
const {url,publishableKey}=JSON.parse(await readFile('config/auth.public.json','utf8'));
try{
const response=await fetch(new URL('/auth/v1/health',url),{headers:{apikey:publishableKey},signal:AbortSignal.timeout(12000)});
if(!response.ok)throw Error('Auth health HTTP '+response.status);
console.log('Supabase Auth health HTTP '+response.status);
for(const name of ['game_matchmake','practice_opponent','arcade_rematch']){
 const args=name==='game_matchmake'?{p_game:0,p_unit:'all',p_lesson:'all'}:name==='practice_opponent'?{p_kind:0,p_scope:'0/easy'}:{p_previous:null};
 const r=await fetch(new URL('/rest/v1/rpc/'+name,url),{method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(12000)});
 const data=await r.json();
 if(![401,403].includes(r.status)||data.code!=='42501')throw Error(name+' HTTP '+r.status+' '+(data.code||'unexpected response'));
 console.log(name+' is installed and denies anonymous execution.');
}

}catch(error){console.error('::error::'+String(error.message)+(error.cause?.code?' ('+error.cause.code+')':''));process.exitCode=1;}
