import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';

const base=process.env.ARCADE_TEST_URL||'http://127.0.0.1:4173/islam/';
const bank=JSON.parse(await readFile(new URL('../public/arcade/bank.json',import.meta.url)));
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const page=await browser.newPage();
const errors=[],counts={catalogScopes:0,legacyButtons:0,practiceButtons:0,rankedScopes:0};
page.on('pageerror',e=>errors.push(e.message));
const options=selector=>page.locator(selector+' option').evaluateAll(opts=>opts.map(o=>o.value));
try{
 await page.goto(base);
 await page.locator('[data-action=guest-name]').click();
 await page.waitForFunction(()=>S.ready&&authState().mode==='guest');
 await page.evaluate(()=>go('educational'));
 for(const unit of await options('#edu-unit')){
  await page.selectOption('#edu-unit',unit);
  for(const lesson of await options('#edu-lesson')){
   await page.selectOption('#edu-lesson',lesson);
   const state=await page.evaluate(({unit,lesson})=>{
    const questions=EducationalContent.pool(S.valid.filter(q=>(!firstScope(q.lesson_id)||q.delivery_allocation==='games_challenges')&&isStandaloneGameQuestion(q)),unit,lesson);
    const legacy=Array.from(document.querySelectorAll('[data-edu=start]'),b=>{
     const game=Number(b.dataset.value),eligible=EducationalContent.eligible(questions,game).length;
     return b.disabled===(eligible<(game===2?5:1));
    });
    const eligible=questions.some(q=>q.type==='multiple_choice'&&q.payload?.options?.length===4&&q.payload.options.some(o=>o.id===q.answer?.option_id)&&q.review?.answer_checked&&q.review?.source_checked&&q.source?.printed_pages?.length);
    const practice=Array.from(document.querySelectorAll('[data-arcade]'),b=>b.disabled===!eligible&&b.dataset.unit===unit&&b.dataset.lesson===lesson);
    return {legacy,practice};
   },{unit,lesson});
   assert.equal(state.legacy.length,13);assert.ok(state.legacy.every(Boolean),unit+' '+lesson);
   assert.equal(state.practice.length,4);assert.ok(state.practice.every(Boolean),unit+' '+lesson);
   counts.catalogScopes++;counts.legacyButtons+=13;counts.practiceButtons+=4;
  }
 }
 await page.locator('[data-arcade-game=blocks]').click();
 const modal=page.locator('dialog.arcade-modal'),select=(name,value)=>modal.locator('[name="'+name+'"]').selectOption(value);
 for(const sem of ['1','2']){
  await select('semester',sem);await select('scope','lessons');
  const units=await modal.locator('[name=unit] option').evaluateAll(o=>o.map(x=>x.value));
  for(const unit of units){
   await select('unit',unit);
   const lessons=await modal.locator('fieldset input').evaluateAll(inputs=>inputs.map(x=>x.value));
   assert.deepEqual(lessons,[...bank.lessons.filter(l=>String(l.semester)===sem&&l.unit===unit).map(l=>l.id)]);
   for(const lesson of lessons){
    const checkbox=modal.locator('fieldset input[value="'+lesson+'"]');
    await checkbox.check();
    for(const level of ['easy','medium','hard']){
     await select('level',level);
     const n=bank.questions.filter(q=>q.lesson===lesson&&q.level===level).length;
     assert.ok((await modal.locator('.inventory').innerText()).includes('المتاح '+n+' سؤال'),lesson+'/'+level);
     assert.equal(await modal.locator('[type=submit]').isDisabled(),n<3);counts.rankedScopes++;
    }
    await checkbox.uncheck();
   }
  }
 }
 assert.deepEqual(errors,[]);
 await mkdir('reports/arcade-redesign',{recursive:true});
 await writeFile('reports/arcade-redesign/scope.json',JSON.stringify({counts,errors},null,2)+'\n');
 console.log(counts);
}finally{await browser.close();}
