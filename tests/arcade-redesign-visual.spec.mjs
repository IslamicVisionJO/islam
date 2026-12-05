import {chromium} from 'playwright';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';

const base=process.env.ARCADE_TEST_URL||'http://127.0.0.1:4173/islam/';
const phase=process.env.ARCADE_PHASE||'after';
const dir='reports/arcade-redesign/'+phase;
const bank=JSON.parse(await readFile(new URL('../public/arcade/bank.json',import.meta.url)));
const kindNames=['blocks','space','bubbles','tiles'];
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
await mkdir(dir,{recursive:true});

async function check(width,height){
 const context=await browser.newContext({viewport:{width,height},hasTouch:width<500});
 const page=await context.newPage();
 const errors=[],missing=[],games=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))missing.push(r.status()+' '+r.url().slice(base.length));});
 page.on('dialog',d=>d.accept());
 page.setDefaultTimeout(8000);
 const tap=async selector=>{const b=page.locator(selector).first();await b.click();};
 const edu=(a,v)=>tap('[data-edu="'+a+'"]'+(v===undefined?'':'[data-value="'+v+'"]'));
 async function capture(id,scene){
  const el=page.locator(scene).first();
  await el.waitFor({state:'visible'});
  await el.evaluate(e=>e.scrollIntoView({block:'start',behavior:'instant'}));
  await page.waitForTimeout(250);
  await page.screenshot({path:dir+'/'+width+'-'+id+'.jpg',quality:76,type:'jpeg'});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow: '+id);
 }
 async function card(id,button){
  const el=page.locator(button).first().locator('xpath=ancestor::article[1]');
  await el.scrollIntoViewIfNeeded();
  const title=(await el.locator('h2,h3').first().innerText()).trim();
  const im=el.locator('img').first();
  let cover=null;
  if(await im.count()){
   cover=await im.evaluate(async x=>{await x.decode();return {file:new URL(x.currentSrc).pathname,width:x.naturalWidth,height:x.naturalHeight};});
  }
  if(phase==='after'){assert.equal(cover?.width,1920,title+' cover width');assert.equal(cover?.height,1080,title+' cover height');}
  return {id,title,cover};
 }
 try{
  await page.goto(base);
  await tap('[data-action=guest-name]');
  await page.waitForFunction(()=>typeof S!=='undefined'&&S.ready&&authState().mode==='guest');
  await page.evaluate(()=>go('educational'));
  for(let n=0;n<13;n++){
   const id='edu-'+String(n).padStart(2,'0'),row=await card(id,'[data-edu=start][data-value="'+n+'"]');
   await edu('start',n);
   await page.locator('.edu-play').waitFor();
   const q=await page.evaluate(()=>{const g=S.profile.educationalActive;return S.byId.get(g.ids[g.index]);});
   if(n===1){await edu('left',q.answer.pairs[0].left_id);await edu('right',q.answer.pairs[0].right_id);}
   if(n===2)await edu('inspect');
   if(n===3)await edu('spin');
   if(n===6)await edu('clue',0);
   if(n===7)await tap('[data-edu=letter]');
   if(n===9)await tap('[data-edu=cell]');
   if(n===11)await edu('answer',q.answer.option_id);
   await capture(id,'.edu-play');
   if(n===5)await tap('[data-edu=board]');
   if(n===8)await tap('[data-edu=order],[data-edu=left]');
   if(n===12)await tap('[data-edu=recall]');
   if([0,4,10].includes(n))await tap('[data-edu=answer]');
   if(n===3)await page.waitForTimeout(1300);
   await edu('finish');
   await page.locator('[data-edu=replay]').waitFor();
   if(phase==='after'){
    const before=await page.evaluate(()=>S.profile.educationalActive.id);
    await edu('replay');
    await page.locator('.edu-play').waitFor();
    assert.notEqual(await page.evaluate(()=>S.profile.educationalActive.id),before);
    await edu('pause');await page.locator('.edu-paused').waitFor();
    await edu('pause');await page.locator('.edu-play').waitFor();
    await edu('pause');await edu('finish');row.pause=true;row.replay=true;
   }
   await edu('catalog');
   games.push({...row,action:true,result:true});console.log(width,id);
  }
  for(const [n,name] of kindNames.entries()){
   const id='practice-'+name,selector='[data-arcade="'+n+'"]',row=await card(id,selector);
   await tap(selector);await tap('[data-ac=start]');
   const question=page.locator('.arcade-dialog [data-question]');
   const prompt=await question.locator('h3').innerText();
   const correct=await page.evaluate(prompt=>{
    const q=S.valid.find(q=>q.type==='multiple_choice'&&q.prompt===prompt);
    return q.payload.options.find(o=>o.id===q.answer.option_id).text;
   },prompt);
   const opts=question.getByRole('button'),texts=await opts.allTextContents();
   const correctIndex=texts.findIndex(t=>t.slice(3)===correct);assert.notEqual(correctIndex,-1);
   const chooseCorrect=width===390;
   await opts.nth(chooseCorrect?correctIndex:(correctIndex+1)%4).click();
   await question.locator(chooseCorrect?'.correct':'.wrong').waitFor();row.answer=chooseCorrect?'correct':'incorrect';
   await page.getByRole('button',{name:'متابعة اللعب'}).click();
   await tap('[data-ac=up]');await page.waitForTimeout(320);
   await capture(id,'dialog.arcade-dialog');
   await tap('[data-ac=pause]');await tap('[data-ac=pause]');await tap('[data-ac=close]');
   games.push({...row,action:true,pause:true});console.log(width,id);
  }
  for(const name of kindNames){
   const id='ranked-'+name,selector='[data-arcade-game="'+name+'"]',row=await card(id,selector);
   await tap(selector);await tap('.arcade-modal [type=submit]');
   await page.locator('dialog.arcade-modal').getByRole('button',{name:'ابدأ اللعب',exact:true}).click();
   const prompt=await page.locator('.veil p').first().innerText();
   const q=bank.questions.find(q=>q.prompt===prompt);
   const choices=page.locator('.answers button'),txt=await choices.allTextContents();
   const correctIndex=txt.findIndex(t=>t.split(' · ').slice(1).join(' · ')===q.options[q.correct]);
   assert.notEqual(correctIndex,-1);const chooseCorrect=width===390;
   await choices.nth(chooseCorrect?correctIndex:(correctIndex+1)%4).click();
   assert.ok((await page.locator('.veil h2').innerText()).startsWith(chooseCorrect?'✓':'✕'));
   row.answer=chooseCorrect?'correct':'incorrect';await page.locator('dialog.arcade-modal').getByRole('button',{name:'متابعة اللعب'}).click();
   await tap('.pad button');await page.waitForTimeout(320);
   await capture(id,'dialog.arcade-modal');await tap('[data-action=pause]');
   await page.locator('dialog.arcade-modal').getByRole('button',{name:'إنهاء الجولة',exact:true}).click();await page.getByText('حُفظت نتيجة الجولة.').waitFor();
   if(phase==='after'){
    await page.locator('dialog.arcade-modal').getByRole('button',{name:'إعادة اللعب'}).click();
    await page.locator('.arcade-modal [type=submit]').waitFor();row.replay=true;
   }
   await page.locator('dialog.arcade-modal').getByRole('button',{name:'العودة إلى الألعاب'}).click();
   games.push({...row,action:true,pause:true,result:true});console.log(width,id);
  }
  const row=await card('wall','.wall-catalog [data-page=wall]');
  await tap('.wall-catalog [data-page=wall]');await tap('[data-wall=practice]');
  await page.locator('.wall-choice').first().waitFor();await capture('wall','.wall-play');
  await tap('[data-wall=pause]');await tap('[data-wall=resume]');await tap('.wall-choice');await tap('[data-wall=exit]');
  await page.locator('[data-wall=replay]').waitFor();games.push({...row,action:true,pause:true,result:true});
  assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);assert.equal(games.length,22);
 }finally{
  await writeFile(dir+'/'+width+'.json',JSON.stringify({phase,width,height,games,errors,missing},null,2)+'\n');
  await context.close();
 }
}
try {
 const result=await Promise.allSettled([check(390,844),check(1280,900)]);
 for(const r of result)if(r.status==='rejected')throw r.reason;
}finally{await browser.close();}
