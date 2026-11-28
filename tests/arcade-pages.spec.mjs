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
 for(const id of ['blocks','space','bubbles','tiles']){
  await page.locator('[data-arcade-game='+id+']').click();
  const modal=page.locator('dialog.arcade-modal');
  assert.ok(await modal.locator('.intro img').evaluate(async img=>{await img.decode();return img.naturalWidth>=480;}));
  await modal.locator('[type=submit]').click();await modal.getByRole('button',{name:'ابدأ اللعب',exact:true}).click();
  assert.equal(await modal.locator('.answers button').count(),4);
  await modal.locator('.answers button').first().click();await modal.getByRole('button',{name:'متابعة اللعب'}).click();
  await modal.locator('[data-action=pause]').click();await modal.getByRole('button',{name:'إنهاء الجولة',exact:true}).click();
  await modal.getByText('حُفظت نتيجة الجولة.').waitFor();await modal.getByRole('button',{name:'العودة إلى الألعاب'}).click();
 }
 await page.goto(new URL('arcade/offline.html',base).href);await page.context().setOffline(true);await page.getByRole('button',{name:'أبراج النور'}).click();
 await page.locator('[type=submit]').click();await page.getByRole('button',{name:'ابدأ اللعب',exact:true}).click();assert.equal(await page.locator('.answers button').count(),4);
 assert.deepEqual(errors,[]);console.log('Passed public guest browser flows for four games and offline HTML.');
}finally{await browser.close();}
