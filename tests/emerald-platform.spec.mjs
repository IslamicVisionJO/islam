import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';

const base='http://127.0.0.1:4173/islam/';
const fixture=await readFile('tests/fixtures/authorized-account.js','utf8');
const browser=await chromium.launch({args:['--no-sandbox']});
const errors=[];
try{
 const context=await browser.newContext({viewport:{width:1366,height:900}});
 await context.route('**/*',async route=>{
  if(new URL(route.request().url()).origin!==new URL(base).origin)return route.abort();
  if(route.request().resourceType()!=='document')return route.continue();
  const response=await route.fetch();
  return route.fulfill({response,body:(await response.text()).replace('startApplication();',fixture+'\nstartApplication();')});
 });
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);
 await page.waitForFunction(()=>S.ready);
 assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(16, 185, 130)');
 assert.equal(await page.locator('.sidebar').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(16, 42, 36)');
 for(const sel of ['.brand .platform-wordmark','.dashboard-hero .platform-wordmark','.site-footer .platform-wordmark']){
  assert.deepEqual(await page.locator(sel+' .brand-accent').allTextContents(),['مية','مية']);
 }
 // Exercise actual settings controls and the shared question/solution styles.
 await page.evaluate(()=>go('settings'));
 const colors=await page.evaluate(()=>{
  const style=(sel,prop='backgroundColor')=>getComputedStyle(document.querySelector(sel))[prop];
  return {panel:style('.settings-grid .panel'),field:style('#setting-name'),select:style('#setting-theme'),
   check:style('#effects-low'),range:style('#sound-volume','accentColor'),text:style('#setting-name','color')};
 });
 assert.deepEqual(colors,{panel:'rgb(16, 185, 130)',field:'rgb(16, 185, 130)',select:'rgb(16, 185, 130)',
  check:'rgb(16, 185, 130)',range:'rgb(6, 91, 65)',text:'rgb(16, 42, 36)'});
 // Surface and text contrast are tested on the exact default page green.
 const contrast=await page.evaluate(()=>{
  const luminance=rgb=>{const v=rgb.match(/\d+/g).slice(0,3).map(n=>Number(n)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);return .2126*v[0]+.7152*v[1]+.0722*v[2];};
  const bg=luminance(getComputedStyle(document.body).backgroundColor);
  const root=getComputedStyle(document.documentElement);
  return ['--fg','--sub','--muted','--line'].map(key=>{
   const el=document.createElement('span');el.style.color=root.getPropertyValue(key);document.body.append(el);
   const l=luminance(getComputedStyle(el).color);el.remove();return (Math.max(bg,l)+.05)/(Math.min(bg,l)+.05);
  });
 });
 assert.ok(contrast.slice(0,3).every(n=>n>=4.5));
 assert.ok(contrast[3]>=3);
 await page.locator('#effects-low').check();
 assert.equal(await page.locator('#effects-low').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(6, 91, 65)');
 await page.locator('#effects-low').uncheck();
 await page.locator('#sound-volume').focus();
 await page.keyboard.press('ArrowLeft');
 const qa=await page.evaluate(()=>{
  const sample=document.createElement('section');sample.innerHTML='<article class="question-card"><div class="question-body"><h3>سؤال</h3><button class="choice">إجابة</button></div></article><article class="book-answer">حل</article>';
  document.querySelector('.main-column').append(sample);
  const result=[...sample.querySelectorAll('.question-card,.choice,.book-answer')].map(el=>getComputedStyle(el).backgroundColor);
  sample.remove();return result;
 });
 assert.deepEqual(qa,['rgb(16, 185, 130)','rgb(16, 185, 130)','rgb(16, 185, 130)']);
 for(const track of ['btec','academic']){
  await page.evaluate(()=>Learning.catalog());
  await page.locator('[data-learning=track][data-id='+track+']').click();
  for(const year of ['btec1','btec2']){
   await page.locator('[data-learning=year][data-id='+year+']').last().click();
   const expected=track==='academic'?(year==='btec1'?'الفصل الدراسي الأول':'الفصل الدراسي الثاني'):(year==='btec1'?'السنة الأولى BTEC':'السنة الثانية BTEC');
   assert.equal(await page.locator('main h1').innerText(),expected);
   await page.locator('.learning-units [data-learning=unit]').first().click();
   await page.locator('.learning-units [data-learning=open]').first().click();
   const id=await page.evaluate(()=>Learning.selectedLesson());
   assert.equal(id,year==='btec1'?'s1_u01_l01':'u01_l01');
   const oldURL=page.url();
   await page.reload();await page.waitForFunction(()=>S.ready&&Learning.selectedLesson());
   assert.equal(page.url(),oldURL);
   assert.equal(await page.evaluate(()=>Learning.selectedLesson()),id);
   if(track==='academic'&&year==='btec2'){
    await page.locator('[data-learning=tab][data-id=solutions]').click();
    await page.getByRole('button',{name:'العودة إلى شرح الدرس'}).click();
    assert.ok(page.url().includes('#learning/academic/'));
   }
   await page.locator('.learning-trail [data-learning=track]').click();
  }
 }
 for(const width of [360,768,1366]){
  await page.setViewportSize({width,height:850});
  await page.evaluate(()=>Learning.catalog());
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 }
 await page.evaluate(()=>{S.settings.backgroundColor='';S.settings.theme='dark';render();});
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'dark');
 await page.evaluate(()=>{S.settings.backgroundColor='';S.settings.theme='light';render();});
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'light');
 assert.deepEqual(errors,[]);
 console.log('PASS emerald default, wordmark, all four curriculum routes, history, responsive layouts and alternate themes (synthetic account)');
}finally{await browser.close();}
