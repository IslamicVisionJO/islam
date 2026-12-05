import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

// Play every animation frame on a virtual clock, through the shipped guest UI.
const base=process.env.ARCADE_TEST_URL||'http://127.0.0.1:4173/islam/';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
async function round(kind){
 const page=await browser.newPage({viewport:{width:800,height:900}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(base);await page.locator('[data-action=guest-name]').click();
  await page.waitForFunction(()=>S.ready&&authState().mode==='guest');
  await page.evaluate(()=>go('educational'));await page.locator('[data-arcade="'+kind+'"]').click();
  const d=page.locator('.arcade-dialog'),question=d.locator('[data-question]'),result=d.locator('[data-result]');
  await page.clock.install();
  await d.locator('[data-ac=start]').click();
  for(let i=0;i<50&&!await result.isVisible();i++){
   if(await question.isVisible()){
    const buttons=question.getByRole('button');
    await buttons.first().dispatchEvent('click');
    await question.getByRole('button',{name:'متابعة اللعب'}).dispatchEvent('click');
   }
   if(kind===0){
    for(let n=0;n<200;n++)await d.locator('[data-ac=down]').dispatchEvent('click');
   }
   await page.clock.runFor(5000);
  }
  await result.waitFor({state:'visible',timeout:3000});
  const reason=await result.locator('h3').textContent(),score=await result.locator('p').first().textContent();
  await d.locator('[data-ac=again]').dispatchEvent('click');await d.locator('[data-ac=start]').dispatchEvent('click');
  await question.getByRole('button').first().waitFor();
  assert.deepEqual(errors,[]);return {kind,reason,score,replay:true,errors};
 }finally{await page.close();}
}
try{
 const results=await Promise.all([round(0),round(1),round(2),round(3)]);
 await mkdir('reports/arcade-redesign',{recursive:true});
 await writeFile('reports/arcade-redesign/practice-results.json',JSON.stringify(results,null,2)+'\n');
 console.log(results);
}finally{await browser.close();}
