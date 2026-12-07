import './accept-confirmations.mjs';
import {chromium} from 'playwright';import fs from 'node:fs/promises';import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});const context=await browser.newContext({viewport:{width:390,height:844}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
const review=process.argv.includes('--review');const base=review?'http://127.0.0.1:4174':'http://127.0.0.1:4173';
const fixture=await fs.readFile('tests/fixtures/authorized-account.js','utf8');await page.route(base+'/**',async route=>{if(route.request().resourceType()!=='document'){await route.continue();return;}const r=await route.fetch();await route.fulfill({response:r,body:(await r.text()).replace('startApplication();',fixture+'\nstartApplication();')});});
await page.goto(base);await page.waitForFunction(()=>typeof S!=='undefined'&&S.valid.length>0);await page.evaluate(()=>go('educational'));if(process.env.GAME_YEAR==='1')await page.selectOption('#edu-unit','s1_all');
const click=async(a,v)=>{await page.locator(`[data-edu="${a}"]${v===undefined?'':`[data-value="${v}"]`}`).first().click();};const state=()=>page.evaluate(()=>structuredClone(S.profile.educationalActive));const question=async()=>{const g=await state();return page.evaluate(id=>structuredClone(S.byId.get(id)),g.ids[g.index]);};
async function solve(q,wrong=false){if(q.type==='matching'){for(const p of q.answer.pairs){await click('left',p.left_id);await click('right',wrong?q.payload.right.find(x=>x.id!==p.right_id).id:p.right_id);}await click('submit');}else if(q.type==='ordering'){for(const id of wrong?[...q.answer.ordered_ids].reverse():q.answer.ordered_ids)await click('order',id);await click('submit');}else await click('answer',q.type==='true_false'?String(wrong?!q.answer.value:q.answer.value):wrong?q.payload.options.find(x=>x.id!==q.answer.option_id).id:q.answer.option_id);}
const outcomes=[];
try{for(let game=0;game<13;game++){
 await click('start',String(game));let rounds=0;
 while(!(await state()).done){if(++rounds>35)throw Error('round loop '+game);let g=await state(),q=await question();
 if(rounds===1&&process.env.GAME_SCREENSHOTS)await page.locator('.edu-play').screenshot({path:'reports/gameplay-first/edu-'+game+'.png'});
 if(game===3&&!g.open){await click('spin');await page.waitForTimeout(1300);}
 if(game===5&&!g.open){const i=g.ids.findIndex((_,i)=>!g.used.includes(i));await click('board',i);q=await question();}
 if(game===6&&!g.open){for(let i=0;i<Math.min(3,g.ids.length);i++)await click('clue',i);await click('open');}
 if(game===7){const target=g.terms[g.index].normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640\s]/g,'');const used=new Set();for(const ch of target){const l=g.letters.find(x=>x.text===ch&&!used.has(x.id));used.add(l.id);await click('letter',l.id);}await click('spell');}
 else if(game===9){for(let r=0;r<g.words.length;r++){const start=g.offsets?.[r]||0;await click('cell',`${r},${start}`);await click('cell',`${r},${start+g.words[r].length-1}`);}continue;}
 else if(game===12){for(const pair of q.answer.pairs){await click('flip',g.memoryDeck.findIndex(x=>x.side==='left'&&x.id===pair.left_id));await click('flip',g.memoryDeck.findIndex(x=>x.side==='right'&&x.id===pair.right_id));}}
 else{
  if(game===2){await click('inspect');const key=await page.locator('.edu-keyrack strong').textContent();await click('choose-key',key);await click('door');}
  if(game===10){await page.waitForFunction(()=>{const a=document.querySelector('.edu-crane i').getBoundingClientRect(),b=document.querySelector('.edu-crane b').getBoundingClientRect();return Math.abs(a.x+a.width/2-b.x-b.width/2)<4;});await page.locator('[data-edu=place]').dispatchEvent('click');}
  if(game===11){for(let i=0;i<g.rotations.length;i++)if(g.rotations[i]%2)await click('rotate',i);await click('connect');}
  if(game===0&&rounds===1)await click('half');await solve(q);
 }
 await page.waitForFunction(()=>S.profile.educationalActive.feedback||S.profile.educationalActive.done);g=await state();assert.ok(g.feedback,'feedback '+game);assert.equal(g.feedback.correct,true,'correct answer '+game);await click('next');
 }
 let g=await state();const before=await page.evaluate(()=>S.results.length);assert.ok(g.items.length);assert.ok(g.score>0);await page.evaluate(()=>validateBackup({app:'tahadi-islamic',version:1,records:{profile:S.profile,results:S.results}},S.byId));await page.reload();await page.waitForFunction(()=>S.valid.length>0);await page.evaluate(()=>go('educational'));assert.equal((await state()).id,g.id);assert.equal(await page.evaluate(()=>S.results.length),before);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'mobile overflow '+game);outcomes.push({game:game+1,rounds:g.items.length,score:g.score,passed:true});await click('catalog');if(process.env.GAME_YEAR==='1')await page.selectOption('#edu-unit','s1_all');}
 // Wrong answer, timeout, duplicate clicks, retry and restoration during a round.
 await page.selectOption('#edu-unit','u01');await page.selectOption('#edu-lesson','u01_l01');await page.selectOption('#edu-timer','5');await click('start','4');let q=await question();await solve(q,true);assert.equal((await state()).feedback.correct,false);await click('next');let g=await state();assert.ok(g.ids.every(id=>id.startsWith('u01_l01')));await page.reload();await page.waitForFunction(()=>S.valid.length>0);await page.evaluate(()=>go('educational'));await page.waitForTimeout(5400);assert.equal((await state()).feedback.correct,false);await click('finish');await click('catalog');
 await click('start','0');q=await question();await page.evaluate(id=>{const b=document.querySelector(`[data-edu="answer"][data-value="${id}"]`);b.click();b.click();},q.answer.option_id);await page.waitForFunction(()=>S.profile.educationalActive.items.length===1);assert.equal((await state()).items.length,1);await click('finish');await click('catalog');
 await page.locator('[data-edu="start"][data-value="1"]').focus();await page.keyboard.press('Enter');assert.equal((await state()).game,1);await click('finish');await click('catalog');
 await page.setViewportSize({width:360,height:800});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await page.setViewportSize({width:1280,height:900});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await page.screenshot({path:'artifacts/educational-catalog.png',fullPage:true});assert.deepEqual(errors,[]);await fs.writeFile(review?'review/reports/game-browser-results.json':'test-results/educational-ui-results.json',JSON.stringify({outcomes,scope:true,timeout:true,wrongAnswer:true,restoration:true,duplicatePrevention:true,keyboard:true,widths:[360,390,1280],errors},null,2));console.log(JSON.stringify(outcomes));
}finally{await browser.close();}
