import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {createServer} from 'node:http';
const src=await readFile(new URL('../src/arcade-games.js',import.meta.url),'utf8');
const catalog=await readFile(new URL('../src/arcade.js',import.meta.url),'utf8');
const server=createServer((req,res)=>{res.setHeader('content-type','text/html; charset=utf-8');res.end('<!doctype html><html dir="rtl"><body><main id="catalog"></main></body></html>');});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
const results=[];
try {
 browser=await chromium.launch({headless:true,executablePath:existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined});
 for (const size of [{width:390,height:844},{width:1440,height:900}]){
  const page=await browser.newPage({viewport:size,hasTouch:size.width<500});
  const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.addScriptTag({content:"const e=s=>String(s);const S={valid:Array.from({length:8},(_,i)=>({id:'q'+i,unit_id:'u',lesson_id:'l',difficulty:'easy',type:'multiple_choice',prompt:'سؤال اختبار '+i,payload:{options:['a','b','c','d'].map(id=>({id,text:id}))},answer:{option_id:'a'},explanation:'تفسير اختباري',source:{printed_pages:[7]},review:{answer_checked:true,source_checked:true}}))};const EducationalContent={pool:b=>b};const firstScope=()=>false,isStandaloneGameQuestion=()=>true,storageScope=()=> 'guest',notify=()=>{};"});
  await page.addScriptTag({content:catalog});
  await page.addScriptTag({content:src});
  await page.evaluate(()=>document.querySelector('#catalog').innerHTML=ArcadeGames.cards(S.valid,'u','l'));
  for(let kind=0;kind<3;kind++){
   await page.locator('[data-arcade="'+kind+'"]').click();
   const dialog=page.locator('dialog.arcade-dialog');
   assert.equal(await dialog.isVisible(),true);
   await dialog.locator('[data-ac=start]').click();
   const question=dialog.locator('[data-question]');
   assert.ok(await question.isHidden());
   const canvas=dialog.locator('canvas');
   await canvas.waitFor({state:'visible'});
   await page.waitForFunction(()=>{const c=document.querySelector('dialog canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=4;i<d.length;i+=4){if(d[i]!==d[0]||d[i+1]!==d[1]||d[i+2]!==d[2])return true;}return false;});
   const box=await canvas.boundingBox();
   assert.ok(box.width>0&&box.height>0&&box.x>=0&&box.x+box.width<=size.width+1);
   if(kind===0){await page.keyboard.press('ArrowUp');await page.keyboard.press('ArrowDown');}
   if(kind===1){await page.keyboard.press('ArrowRight');await page.keyboard.press('Space');}
   if(kind===2){await canvas.click({position:{x:box.width/2,y:box.height/4}});}
   if(kind===3){await page.keyboard.press('d');}
   if(kind===0||kind===2){await question.waitFor({state:'visible'});await question.getByRole('button',{name:/\. a$/}).click();await question.waitFor({state:'hidden'});assert.match(await dialog.locator('[data-help]').innerText(),kind===0?/تم إسقاط/:/انطلقت الفقاعة/);
    await dialog.locator('[data-ac=down]').click();
    if(kind===2&&await question.isHidden()){await page.waitForTimeout(1500);await dialog.locator('[data-ac=down]').click();}
    await question.waitFor({state:'visible'});await question.getByRole('button',{name:/\. b$/}).click();await question.waitFor({state:'hidden'});assert.match(await dialog.locator('[data-help]').innerText(),kind===0?/عمود مختلف|أضيف صف/:/نزل صف كامل/);
   }else if(kind===1){
    await question.waitFor({state:'visible'});
    // Enemy shots can reduce health before the first question. Capture the
    // actual HUD immediately before and after the real click, in one event.
    const wrongButton=question.getByRole('button',{name:/\. b$/});
    await wrongButton.evaluate(button=>{
     const hud=()=>Number(document.querySelector('[data-health]').textContent.match(/\d+$/)[0]);
     button.addEventListener('click',()=>{window.__spaceAnswerHealth={before:hud()};},{capture:true,once:true});
     button.addEventListener('click',()=>{Object.assign(window.__spaceAnswerHealth,{after:hud(),help:document.querySelector('[data-help]').textContent,finished:!document.querySelector('[data-result]').hidden});},{once:true});
    });
    await wrongButton.click();
    await question.waitFor({state:'hidden'});
    const effect=await page.evaluate(()=>window.__spaceAnswerHealth);
    assert.ok(effect.before>=1&&effect.before<=3);
    assert.match(effect.help,/تجمّدت المركبة/);
    if(effect.before===1){
     assert.equal(effect.finished,true);
     assert.match(await dialog.locator('[data-result] h3').innerText(),/انتهت فرص المركبة/);
    }else{
     assert.equal(effect.after,effect.before-1);
     assert.equal(effect.finished,false);
    }
   }
   if(await dialog.locator('[data-play]').isVisible()){
    await dialog.locator('[data-ac=pause]').click();
    assert.match(await dialog.locator('[data-ac=pause]').innerText(),/استئناف/);
    await dialog.locator('[data-ac=pause]').click();
   }
   await dialog.locator('[data-ac=close]').click();
   assert.equal(await dialog.count(),0);
   assert.deepEqual(errors,[]);
   results.push({width:size.width,kind,pass:true});
  }
  // Mock transport only: the SQL suite independently tests actual RPC permissions and grading.
  if(size.width>500){
   await page.addScriptTag({content:`
    const rankCalls=[];
    const Auth={platformRpc:async(name,args)=>{
     rankCalls.push({name,args});
     if(name==='platform_arcade_start')return 'ranked-'+args.p_game;
     if(name==='platform_arcade_question')return {token:'issued-'+args.p_session,prompt:'سؤال أصدره الخادم',options:['خادم صحيح','خادم خطأ','بديل','آخر'],remainingMs:19000};
     if(name==='platform_arcade_answer')return {correct:args.p_choice===0,answer:'خادم صحيح'};
     if(name==='platform_arcade_end')return null;
     throw Error('unexpected RPC: '+name);
    }};
    const PlatformRanking={invalidate(){}};
   `});
   for(let kind=0;kind<3;kind++){
    await page.locator('[data-arcade="'+kind+'"]').click();
    const dialog=page.locator('dialog.arcade-dialog');
    await dialog.locator('[data-mode]').selectOption('ranked');
    await dialog.locator('[data-ac=start]').click();
    const canvas=dialog.locator('canvas'),question=dialog.locator('[data-question]');
    await canvas.waitFor({state:'visible'});
    if(kind===0)await dialog.locator('[data-ac=down]').click();
    if(kind===2){const box=await canvas.boundingBox();await canvas.click({position:{x:box.width/2,y:box.height/4}});}
    await question.getByText('سؤال أصدره الخادم',{exact:true}).waitFor({state:'visible'});
    await question.getByRole('button',{name:/خادم صحيح$/}).click();
    await question.waitFor({state:'hidden'});
    assert.match(await dialog.locator('[data-help]').innerText(),[/تم إسقاط/,/حياة إضافية/,/انطلقت الفقاعة/][kind]);
    const answerCall=await page.evaluate(()=>rankCalls.filter(x=>x.name==='platform_arcade_answer').at(-1));
    assert.deepEqual(answerCall.args,{p_session:'ranked-'+kind,p_token:'issued-ranked-'+kind,p_choice:0});
    await dialog.locator('[data-ac=finish]').click();
    assert.match(await dialog.locator('[data-rank-status]').innerText(),/أكدها الخادم/);
    await dialog.locator('[data-ac=close]').click();
    results.push({width:size.width,kind,ranked:true,pass:true});
   }
   const calls=await page.evaluate(()=>rankCalls);
   assert.equal(calls.filter(x=>x.name==='platform_arcade_start').length,3);
   assert.equal(calls.filter(x=>x.name==='platform_arcade_end').length,3);
   assert.ok(!calls.some(x=>x.name==='platform_credit_answers'));
   assert.deepEqual(errors,[]);
  }
  await page.close();
 }
 console.log(JSON.stringify(results,null,2));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
