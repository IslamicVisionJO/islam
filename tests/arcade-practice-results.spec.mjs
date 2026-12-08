import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';

// Play every animation frame on a virtual clock, through the shipped guest UI.
const base=process.env.ARCADE_TEST_URL||'http://127.0.0.1:4173/islam/';
const browser=await chromium.launch({executablePath:process.env.ARCADE_TEST_URL?process.env.CHROMIUM_PATH:'/usr/bin/chromium',args:['--no-sandbox']});
async function round(kind){
 const page=await browser.newPage({viewport:{width:800,height:900}});await page.bringToFront();
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 try{
  await page.goto(base);await page.locator('[data-action=guest-name]').click();
  await page.waitForFunction(()=>S.ready&&authState().mode==='guest');
  await page.evaluate(()=>go('educational'));if(process.env.GAME_YEAR==='1')await page.selectOption('#edu-unit','s1_all');await page.locator('[data-arcade="'+kind+'"]').click();
  const d=page.locator('.arcade-dialog'),question=d.locator('[data-question]'),result=d.locator('[data-result]');
  await page.clock.install({time:new Date('2026-01-01T12:00:00Z')});await page.clock.pauseAt(new Date('2026-01-01T12:00:01Z'));
  await d.locator('[data-ac=start]').click();
  await d.locator('canvas').focus();if(kind!==3)await page.keyboard.press('ArrowRight');
  if(kind!==3)await d.locator('canvas').click({position:{x:100,y:110}});
  // Blocks ask on confirmed placement; bubbles ask on a chosen shot.
  if(kind===0)await d.locator('[data-ac=down]').dispatchEvent('click');
  if(kind===2&&!await question.isVisible())await d.locator('[data-ac=down]').dispatchEvent('click');
  if(process.env.GAME_SCREENSHOTS){await page.clock.runFor(100);const png=await d.locator('canvas').evaluate(canvas=>canvas.toDataURL());await writeFile('reports/gameplay-first/practice-'+kind+'.png',Buffer.from(png.split(',')[1],'base64'));}
  for(let t=0;t<8&&!await question.isVisible();t++)await page.clock.runFor(600);assert.ok(await question.isVisible(),'Expected checkpoint in practice game '+kind);await question.getByRole('button').first().dispatchEvent('click');assert.ok(await question.isHidden());
  for(let i=0;i<50&&!await result.isVisible();i++){
   if(await question.isVisible()){
    const buttons=question.getByRole('button');
    await buttons.first().dispatchEvent('click');
    assert.ok(await question.isHidden());
   }
   if((kind===0||kind===2)&&!await result.isVisible()&&!await question.isVisible()){
    await d.locator('[data-ac=down]').dispatchEvent('click');
   }
   if(!await question.isVisible()&&!await result.isVisible())await page.clock.runFor(8000);
  }
  await result.waitFor({state:'visible',timeout:3000});
  const reason=await result.locator('h3').textContent(),score=await result.locator('p').first().textContent();
  await d.locator('[data-ac=again]').dispatchEvent('click');await d.locator('[data-ac=start]').dispatchEvent('click');
  assert.ok(await d.locator('canvas').isVisible());assert.ok(await question.isHidden());
  assert.deepEqual(errors,[]);return {kind,reason,score,replay:true,errors};
 }finally{await page.close();}
}
try{
 // Games intentionally pause hidden tabs: test one foreground tab at a time.
 const results=[];for(const kind of [0,1,2])results.push(await round(kind));
 await mkdir('reports/gameplay-first',{recursive:true});
 await writeFile('reports/gameplay-first/practice-results.json',JSON.stringify(results,null,2)+'\n');
 console.log(results);
}finally{await browser.close();}
