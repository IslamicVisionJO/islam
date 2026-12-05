import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.ARCADE_TEST_URL || 'http://127.0.0.1:4173/islam/';
const phase = process.env.ARCADE_PHASE || 'after';
const dir = 'reports/arcade-redesign/'+phase;
await mkdir(dir,{recursive:true});
const browser = await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try {
 for (const width of [390,1280]) {
  const page = await browser.newPage({viewport:{width,height:width===390?844:900}});
  const errors=[], results=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base);
  await page.locator('[data-action=guest-name]').click();
  await page.waitForFunction(()=>S.ready && S.valid.length);
  await page.evaluate(()=>go('challenges'));
  const cards=page.locator('.mode-grid [data-mode]');
  assert.equal(await cards.count(),11);
  if(phase==='after'){
   const images=page.locator('.challenge-invite img,.mode-card img');
   assert.equal(await images.count(),12);
   for(const im of await images.all()){
    await im.scrollIntoViewIfNeeded();
    assert.deepEqual(await im.evaluate(async x=>{await x.decode();return [x.naturalWidth,x.naturalHeight];}),[1920,1080]);
   }
  }
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await page.screenshot({path:dir+'/'+width+'-challenges.jpg',quality:80});
  // Exercise the saved-guest session without changing grading or persisting production data.
  // An actual failed training answer supplies a mistake for the review round.
  for(const mode of await page.evaluate(()=>modes.map(m=>m[0]))){
   await page.evaluate(async mode=>{
    await createSession(mode,'u01_l01','easy',mode==='boss'?'u01':'all',2,['أمل','زيد'],'none');
   },mode);
   assert.equal(await page.evaluate(()=>S.session?.mode),mode);
   if(phase==='after'){
    await page.locator('.challenge-board').waitFor();
    if(['training','mistakes','exam'].includes(mode)){
     const b=page.locator('[data-action=review-flag]');
     await b.click();
     await page.waitForFunction(()=>S.session.reviewFlags.includes(S.session.questions[S.session.current].id));
    }
    if(['boss','random'].includes(mode)){
     const route=page.locator('[data-action=next-lesson-route]').last();
     const id=await route.getAttribute('data-lesson');
     await route.click();
     assert.equal(await page.evaluate(()=>S.session.questions[1].lesson_id),id);
    }
    if(mode==='speed')assert.equal(await page.locator('#speed-meter').count(),1);
   }
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.screenshot({path:dir+'/'+width+'-mode-'+mode+'.jpg',quality:72});
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),mode+' width');
   await page.evaluate(async mode=>{
    if(mode==='duel')document.querySelector('[data-action=start-duel-turn]').click();
    if(mode==='exam')await submitExam();
    else {
     await autoAnswer(null,true);
     if(S.session)await finishSession();
    }
   },mode);
   await page.waitForFunction(()=>!S.busy && !S.session);
   assert.equal(await page.evaluate(()=>S.finished.mode),mode);
   if(phase==='after' && ['training','mistakes','exam'].includes(mode))assert.ok(await page.evaluate(()=>S.finished.items.some(i=>i.flagged)));
   results.push(mode);
  }
  assert.deepEqual(errors,[]);
  await writeFile(dir+'/'+width+'-challenges.json',JSON.stringify({width,results,errors},null,2));
  await page.close();
 }
} finally { await browser.close(); }
