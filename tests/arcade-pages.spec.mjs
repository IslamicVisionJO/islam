// Uses the public guest flow. No student account or production database writes.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const base=process.env.ARCADE_TEST_URL||'https://islamicvisionjo.github.io/islam/';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await page.locator('[data-action=guest-name]').click();
 await page.locator('.mobile-bottom [data-page=educational]').click();
 page.on('dialog',dialog=>dialog.accept());
 for(const year of ['all','s1_all']){
  await page.selectOption('#edu-unit',year);
  assert.equal(await page.locator('[data-arcade="3"]').count(),0);
  assert.equal(await page.locator('[data-arcade-game], .arcade-shelf').count(),0);
  for(let game=0;game<13;game++){
   await page.locator('[data-edu=start][data-value="'+game+'"]').click();
   const play=page.locator('.edu-play');await play.waitFor();
   const actions=['answer','left','inspect','spin','answer','board','clue','letter','order','cell','place','rotate','flip'];
   let move=play.locator('[data-edu="'+actions[game]+'"]').first();
   if(game===8&&!await move.count())move=play.locator('[data-edu=left]').first();
   await move.click();
   if(game===3)await page.waitForTimeout(1250);
   if(game===0)await page.waitForFunction(()=>!document.querySelector('.million-pending'));
   if(await page.locator('[data-edu=finish]').isVisible())await page.locator('[data-edu=finish]').click();
   await page.locator('[data-edu=catalog]').click();
  }
  for(let kind=0;kind<3;kind++){
   await page.locator('[data-arcade="'+kind+'"]').click();
   const d=page.locator('.arcade-dialog');
   assert.equal(await d.locator('[data-ac=ranked]').count(),0);
   await d.locator('[data-ac=start]').click();await d.locator('canvas').waitFor();
   await page.keyboard.press(kind===3?'KeyF':'ArrowRight');
   await d.locator('[data-ac=pause]').click();await d.locator('[data-ac=pause]').click();
   await d.locator('[data-ac=close]').click();
  }
  await page.locator('.wall-catalog [data-page=wall]').click();
  await page.selectOption('#wall-unit',year);await page.locator('[data-wall=practice]').click();
  await page.locator('[data-runner]').press('ArrowLeft');await page.locator('.wall-choice').first().click();
  await page.locator('[data-wall=exit]').click();await page.locator('[data-wall=replay]').click();
  await page.locator('.mobile-bottom [data-page=educational]').click();
 }
 await page.goto(new URL('arcade/offline.html',base).href);await page.waitForURL('**/index.html');
 assert.deepEqual(errors,[]);console.log('Passed both years for 17 public game entries and the retired arcade link.');
}finally{await browser.close();}
