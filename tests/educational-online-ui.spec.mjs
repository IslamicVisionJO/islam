import './accept-confirmations.mjs';
/** Two isolated browser clients, real PostgreSQL game RPCs, simulated Email Auth transport. */
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {createDuelServer,ids} from './helpers/duel-server.mjs';
const root=new URL('../',import.meta.url),base=process.env.TEST_BASE_URL||'http://127.0.0.1:4173';
const html=await readFile(new URL('dist/index.html',root),'utf8');
assert.ok(html.includes('educational_duel_create'),'Build the online release before running this test');
const testedBuildSha256=createHash('sha256').update(html).digest('hex');
const backend=await createDuelServer({educationalFiles:[
 'migrations/005_educational_online.sql','migrations/006_million_rewards.sql',
 'migrations/009_exclude_unverified_million_seed.sql','migrations/010_standalone_game_questions.sql',
 'migrations/017_educational_live_scores.sql'
]}),browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
const matchmaking=process.argv.includes('--random'),yearScope=process.argv.includes('--first')?'s1_all':'all';
if(matchmaking){await backend.db.exec('create role service_role');for(const file of ['011_wall_challenge','012_wall_matches','014_arcade_rooms','018_game_matchmaking','020_first_activity_content','021_first_activity_rooms'])await backend.db.exec(await readFile(new URL('supabase/migrations/'+file+'.sql',root),'utf8'));}
const contexts=[],results=[],browserErrors=[],externalRequests=[];
let host,guest,admin,roomID,invite,progressBefore;
async function newClient(viewport){
 const context=await browser.newContext({viewport});contexts.push(context);
 await context.exposeBinding('__sqlRPC',(_,payload)=>backend.call(payload));
 await context.exposeBinding('__fixtureEmailAuth',(_,payload)=>backend.auth(payload));
 await context.addInitScript(()=>{
  const key='online-test-only-session';let session;try{session=JSON.parse(localStorage.getItem(key)||'null');}catch{session=null;}
  const callbacks=[],result=data=>Promise.resolve({data,error:null});
  const persist=next=>{session=next;if(next)localStorage.setItem(key,JSON.stringify(next));else localStorage.removeItem(key);callbacks.forEach(cb=>cb(next?'SIGNED_IN':'SIGNED_OUT',next));};
  window.__fixtureSDK={createClient:()=>({
   auth:{getSession:()=>result({session}),onAuthStateChange:cb=>{callbacks.push(cb);return{data:{subscription:{unsubscribe(){}}}};},signInWithPassword:async data=>{const response=await window.__fixtureEmailAuth(data);if(response.data.session)persist(response.data.session);return response;},signOut:async()=>{persist(null);return{error:null};}},
   rpc:(name,args={})=>window.__sqlRPC({name,args,user:session?.user||null}),
   from:()=>({select(){return this;},eq(_,id){this.id=id;return this;},maybeSingle(){return window.__sqlRPC({name:'read_progress',args:{user_id:this.id},user:session?.user||null});}})
  })};
 });
 await context.route('**/*',async route=>{
  const url=new URL(route.request().url());
  if(url.origin!==new URL(base).origin){externalRequests.push(url.origin);return route.abort();}
  if(route.request().resourceType()!=='document')return route.continue();
  const configured=html.replace(/^const AUTH_CONFIG=[^\r\n]*;$/gm,'const AUTH_CONFIG={url:"https://local-postgres.supabase.test",publishableKey:"sb_publishable_browser_fixture_only_1234567890"};');
  assert.ok(configured.includes('const Auth=(()=>{'));
  return route.fulfill({status:200,contentType:'text/html;charset=utf-8',body:configured.replace('const Auth=(()=>{','SupabaseSDK=window.__fixtureSDK;\nconst Auth=(()=>{')});
 });
 const page=await context.newPage();page.on('pageerror',e=>browserErrors.push(e.message));
 await page.goto(base);await page.waitForFunction(()=>typeof S!=='undefined'&&S.ready&&Auth.current().configured);
 return page;
}
async function login(page,email){
 await page.locator('#auth-email').fill(email);await page.locator('#auth-password').fill('local-test-password');
 await page.locator('#auth-email-form button[type=submit]').click();
 await page.waitForFunction(()=>typeof S!=='undefined'&&S.ready&&Auth.current().mode==='account'&&db.status().userId===Auth.current().user.id);
}
async function online(page){await page.evaluate(()=>go('online'));await page.waitForSelector('[data-action="online-create"]');}
async function step(name,fn){const started=Date.now();try{await fn();results.push({name,status:'passed',milliseconds:Date.now()-started});console.log('PASS '+name);}catch(error){results.push({name,status:'failed',error:error.stack,milliseconds:Date.now()-started});console.error('FAIL '+name+': '+error.message);await mkdir('artifacts',{recursive:true});if(host)await host.screenshot({path:'artifacts/online-failure.png',fullPage:true});await writeFile('test-results/educational-online-failure.json',JSON.stringify({name,error:error.stack,host:host?await host.locator('body').innerText():null},null,2));throw error;}}
const user=id=>backend.users.find(u=>u.id===id);const snapshot=async id=>{const r=await backend.call({name:'duel_state',args:{p_room_id:roomID},user:user(id)});assert.equal(r.error,null);return r.data;};
const click=async(page,a,v)=>page.locator(`[data-edu="${a}"]${v===undefined?'':`[data-value="${v}"]`}`).first().click();
async function solve(page,q){if(q.type==='matching'){for(const p of q.answer.pairs){await click(page,'left',p.left_id);await click(page,'right',p.right_id);}await click(page,'submit');}else if(q.type==='ordering'){for(const id of q.answer.ordered_ids)await click(page,'order',id);await click(page,'submit');}else await click(page,'answer',q.type==='true_false'?String(q.answer.value):q.answer.option_id);}
try{
 host=await newClient({width:390,height:844});guest=await newClient({width:1280,height:900});await login(host,'host@example.test');await login(guest,'guest@example.test');
 for(let game=0;game<13;game++)await step(`Game ${game+1}: two clients complete the actual activity with server-scored results`,async()=>{
  await host.evaluate(()=>go('educational'));assert.equal(await host.locator('.edu-catalog .game-cover img').count(),18);assert.equal(await host.locator('.edu-number').count(),0);
  await host.selectOption('#edu-unit',yearScope);await host.selectOption('#edu-lesson','all');await host.selectOption('#edu-duration','custom');await host.locator('#edu-custom-duration').fill('137');await click(host,matchmaking?'random':'online',game);await host.waitForSelector('[data-testid="online-room-code"]');invite=(await host.locator('[data-testid="online-room-code"]').textContent()).trim();
  const recent=await backend.call({name:'duel_recent',user:user(ids.host)});roomID=recent.data.find(r=>r.status==='waiting').id;
  if(matchmaking){await guest.evaluate(()=>go('educational'));await guest.selectOption('#edu-unit',yearScope);await guest.selectOption('#edu-duration','custom');await guest.locator('#edu-custom-duration').fill('137');await click(guest,'random',game);}
  else{await guest.evaluate(()=>go('online'));await guest.waitForTimeout(300);if(await guest.locator('[data-action="online-new"]').count())await guest.locator('[data-action="online-new"]').click();await guest.waitForSelector('#online-code');await guest.locator('#online-code').fill(invite);await guest.locator('#online-join-form button[type=submit]').click();}await guest.waitForSelector('[data-testid=duel-countdown]');assert.equal(await guest.locator('.edu-play').count(),0);await guest.waitForSelector('.edu-play');await host.waitForSelector('.edu-play');
  const initial=await snapshot(ids.host);assert.equal(initial.activity.seconds,137);assert.equal(Date.parse(initial.deadline)-Date.parse(initial.started_at),137000);
  assert.equal(await host.locator('.online-player b').count(),2,'both active score totals are visible');
  assert.ok(initial.players.every(p=>p.score===0),'new room score totals');
  const questions=(await backend.serialize(()=>backend.db.query('select questions from school_private.duel_rooms where id=$1',[roomID]))).rows[0].questions;
  // Reconnection must preserve this room's configured deadline and exact activity content.
  if(game===1){await host.reload();await host.waitForFunction(()=>typeof S!=='undefined'&&S.ready&&Auth.current().mode==='account');await host.evaluate(()=>go('online'));await host.waitForSelector('.edu-play');assert.equal((await snapshot(ids.host)).deadline,initial.deadline);}
  await Promise.all([[host,ids.host],[guest,ids.guest]].map(async ([page,id])=>{
   for(let pos=0;pos<questions.length;pos++){
    const q=questions[pos];if(game===3){await click(page,'spin');assert.equal(await page.locator('.edu-wheel').count(),1);await page.waitForTimeout(400);assert.equal(await page.locator('.edu-wheel').count(),1);await page.waitForTimeout(900);}if(game===5)await click(page,'board',pos);if(game===6&&pos===0){for(let i=0;i<Math.min(3,questions.length);i++)await click(page,'clue',i);await click(page,'open');}else if(game===6){await click(page,'open');}
    if(game===7){const target=q.term.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640\s]/g,'');for(const ch of target){const matches=page.locator('[data-edu=letter]').filter({hasText:new RegExp('^'+ch+'$')});await matches.first().click();}await click(page,'spell');}
    else if(game===9){const word=q.term.normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640\s]/g,'');await click(page,'cell',`${pos},0`);await click(page,'cell',`${pos},${word.length-1}`);}
    else if(game===12){await page.waitForTimeout(2700);for(const id of q.sequence)await click(page,'recall',id);
     const tiles=page.locator('[data-edu=flip]'),seen=new Map();
     for(let i=0;i<await tiles.count();i+=2){for(const j of [i,i+1]){await tiles.nth(j).click();if(!await tiles.count())break;seen.set(await tiles.nth(j).textContent(),j);}await page.waitForTimeout(900);}
     for(const pair of q.answer.pairs){const left=seen.get(q.payload.left.find(x=>x.id===pair.left_id).text),right=seen.get(q.payload.right.find(x=>x.id===pair.right_id).text);if(!await tiles.count())break;if(await tiles.nth(left).isEnabled()){await tiles.nth(left).click();await tiles.nth(right).click();}}}
    else{if(game===2){await click(page,'inspect');await click(page,'choose-key',await page.locator('.edu-keyrack strong').textContent());await click(page,'door');}
    if(game===10){await page.waitForFunction(()=>{const rail=document.querySelector('.edu-crane'),stone=rail?.querySelector('i'),base=rail?.querySelector('b');if(!stone||!base)return false;const a=stone.getBoundingClientRect(),b=base.getBoundingClientRect();if(Math.abs(a.x+a.width/2-b.x-b.width/2)>=4)return false;document.querySelector('[data-edu=place]').click();return true;});}
    if(game===11){for(const tile of await page.locator('[data-edu=rotate]').all()){if((await tile.getAttribute('aria-label')).includes('رأسية'))await tile.click();}await click(page,'connect');}await solve(page,q);}
    await page.waitForFunction(()=>!document.querySelector('.edu-online-shell[disabled]'));
    const state=await snapshot(id),receipt=state.me.receipts.find(x=>x.id===q.id);assert.ok(receipt,`receipt ${game}/${pos}`);assert.equal(receipt.correct,true,`correct ${game}/${pos}`);
    if(pos+1<questions.length&&game!==9)await click(page,'next');
   }
  }));
  // Wait for automatic room synchronization; a manual refresh button disappears when completion arrives.
  await host.waitForSelector('.online-result');await guest.waitForSelector('.online-result');const a=await snapshot(ids.host),b=await snapshot(ids.guest);assert.equal(a.status,'completed');assert.deepEqual(a.result,b.result);assert.equal(a.result.winner_id,null);assert.ok(a.result.scores.every(x=>x.score>0));for(const page of [host,guest])assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'screen overflow');
 });
 assert.ok(results.every(x=>x.status==='passed'));assert.deepEqual(browserErrors,[]);assert.deepEqual(externalRequests,[]);await host.screenshot({path:'artifacts/educational-online-result.png',fullPage:true});await writeFile(new URL('test-results/educational-online-ui.json',root),JSON.stringify({results,browserErrors,externalRequests,sqlBackend:true,authTransport:'simulated',liveSupabase:false,testedBuildSha256},null,2));
}finally{for(const c of contexts)await c.close();await browser.close();await backend.db.close();}
