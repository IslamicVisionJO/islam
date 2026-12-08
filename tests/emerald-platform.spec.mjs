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
 // Keep all historical exact-color checks for the selectable legacy emerald palette.
 await page.evaluate(()=>{S.settings.theme='light';S.settings.backgroundColor='#10b982';S.settings.sidebarColor='#102a24';render();});
 assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(16, 185, 130)');
 assert.equal(await page.locator('.sidebar').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(16, 42, 36)');
 for(const sel of ['.brand .platform-wordmark','.dashboard-hero .platform-wordmark','.site-footer .platform-wordmark']){
  assert.deepEqual(await page.locator(sel+' .brand-accent').allTextContents(),['مية','مية']);
 }
 // The uniform action theme must never recolor navigation or override its active state.
 const savedSidebar=await page.evaluate(()=>{const old=S.settings.sidebarColor;S.settings.sidebarColor='';render();return old;});
 await page.locator('.sidebar .nav-item.active').waitFor({state:'visible'});
 const navColors=await page.evaluate(()=>{
  const style=sel=>getComputedStyle(document.querySelector(sel));
  return {inactive:style('.sidebar .nav-item:not(.active)').backgroundColor,active:style('.sidebar .nav-item.active').backgroundColor};
 });
 assert.equal(navColors.active,'rgb(36, 74, 61)');
 assert.equal(navColors.inactive,'rgba(0, 0, 0, 0)');
 // Mobile button backgrounds are defined by a responsive rule: inspect only while visible.
 await page.setViewportSize({width:390,height:844});
 await page.locator('.mobile-bottom').waitFor({state:'visible'});
 const mobileColors=await page.evaluate(()=>{
  const style=sel=>getComputedStyle(document.querySelector(sel));
  const a=style('.mobile-bottom button.active'),b=style('.mobile-bottom button:not(.active)');
  return {active:a.backgroundColor,inactive:b.backgroundColor,activeColor:a.color,inactiveColor:b.color};
 });
 assert.equal(mobileColors.active,'rgba(0, 0, 0, 0)');
 assert.equal(mobileColors.inactive,'rgba(0, 0, 0, 0)');
 assert.notEqual(mobileColors.activeColor,mobileColors.inactiveColor);
 // Also check the independent custom sidebar palette, which has its own active background.
 await page.evaluate(()=>{S.settings.sidebarColor='#ffffff';render();});
 const customMobile=await page.evaluate(()=>{const s=getComputedStyle(document.querySelector('.mobile-bottom button.active'));return [s.backgroundColor,s.color];});
 assert.deepEqual(customMobile,['rgb(224, 224, 224)','rgb(0, 0, 0)']);
 await page.setViewportSize({width:1366,height:900});
 const customDesktop=await page.locator('.sidebar .nav-item.active').evaluate(el=>{const s=getComputedStyle(el);return [s.backgroundColor,s.color];});
 assert.deepEqual(customDesktop,['rgb(224, 224, 224)','rgb(0, 0, 0)']);
 await page.evaluate(value=>{S.settings.sidebarColor=value;render();},savedSidebar??'');
 // Exercise actual settings controls and the shared question/solution styles.
 await page.evaluate(()=>go('settings'));
 const colors=await page.evaluate(()=>{
  const style=(sel,prop='backgroundColor')=>getComputedStyle(document.querySelector(sel))[prop];
  return {panel:style('.settings-grid .panel'),field:style('#setting-name'),select:style('#setting-theme'),
   check:style('#effects-low'),range:style('#sound-volume','accentColor'),text:style('#setting-name','color')};
 });
 assert.deepEqual(colors,{panel:'rgb(16, 185, 130)',field:'rgb(16, 185, 130)',select:'rgb(7, 92, 67)',
  check:'rgb(7, 92, 67)',range:'rgb(6, 91, 65)',text:'rgb(16, 42, 36)'});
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
 // The change handler awaits persistence and replaces the settings DOM.
 // Wait for the rendered root state, then query the currently connected checkbox.
 await page.locator('#effects-low').check();
 await page.waitForFunction(()=>{
  const el=document.querySelector('#effects-low');
  return document.documentElement.classList.contains('effects-low')&&el?.isConnected&&el.checked&&getComputedStyle(el).backgroundColor==='rgb(6, 91, 65)';
 });
 await page.locator('#effects-low').uncheck();
 await page.waitForFunction(()=>{
  const el=document.querySelector('#effects-low');
  return !document.documentElement.classList.contains('effects-low')&&el?.isConnected&&!el.checked&&getComputedStyle(el).backgroundColor==='rgb(7, 92, 67)';
 });
 await page.locator('#sound-volume').focus();
 await page.keyboard.press('ArrowLeft');
 const qa=await page.evaluate(()=>{
  const sample=document.createElement('section');sample.innerHTML='<article class="question-card"><div class="question-body"><h3>سؤال</h3><button class="choice">إجابة</button></div></article><article class="book-answer">حل</article>';
  document.querySelector('.main-column').append(sample);
  const result=[...sample.querySelectorAll('.question-card,.choice,.book-answer')].map(el=>getComputedStyle(el).backgroundColor);
  sample.remove();return result;
 });
 assert.deepEqual(qa,['rgb(16, 185, 130)','rgb(7, 92, 67)','rgb(16, 185, 130)']);
 const buttons=await page.evaluate(()=>[...document.querySelectorAll('.settings-grid button:not(.btn-danger),.settings-grid select')].map(el=>{const s=getComputedStyle(el);return [s.backgroundColor,s.color];}));
 assert.ok(buttons.length>0&&buttons.every(([bg,fg])=>bg==='rgb(7, 92, 67)'&&fg==='rgb(255, 255, 255)'));
 // Both curricula use the same lesson and question IDs and preserve the path on reload.
 await page.evaluate(()=>Learning.questionsCatalog());
 assert.equal(await page.locator('.learning-tracks [data-learning=track]').count(),2);
 for(const track of ['btec','academic']){
  await page.locator('.learning-tracks [data-learning=track][data-id='+track+']').click();
  assert.equal(await page.locator('.learning-units [data-learning=year]').count(),2);
  for(const year of ['btec1','btec2']){
   await page.locator('.learning-units [data-learning=year][data-id='+year+']').click();
   assert.equal(await page.locator('main h1').innerText(),track==='academic'?(year==='btec1'?'الفصل الدراسي الأول':'الفصل الدراسي الثاني'):(year==='btec1'?'السنة الأولى BTEC':'السنة الثانية BTEC'));
   await page.locator('.learning-units [data-learning=unit]').first().click();
   const id=year==='btec1'?'s1_u01_l01':'u01_l01';
   const hash=new URL(page.url()).hash;
   assert.ok(hash.startsWith('#questions/'+track+'/'+year+'/'));
   await page.reload();await page.waitForFunction(()=>S.ready&&S.page==='units');
   assert.equal(new URL(page.url()).hash,hash);
   await page.locator('.learning-units [data-action=lesson][data-lesson='+id+']').click();
   assert.equal(await page.evaluate(()=>S.lessonId),id);
   await page.locator('[data-learning=questions-unit]').click();
   assert.equal(new URL(page.url()).hash,hash);
   await page.locator('.learning-trail [data-learning=track]').click();
  }
  await page.locator('.learning-trail [data-learning=catalog]').click();
 }
 await page.evaluate(()=>go('challenges'));
 await page.locator('[data-curriculum-track=academic]').click();
 await page.locator('[data-mode=exam].mode-card').click();
 assert.equal(await page.locator('#form-scope option[value=s1_all]').textContent(),'جميع وحدات الفصل الدراسي الأول');
 await page.evaluate(()=>Revision.open('s1_u01_l01'));
 assert.equal(await page.locator('#rev-term option[value="1"]').textContent(),'الفصل الدراسي الأول');
 await page.locator('[data-curriculum-track=btec]').click();
 assert.equal(await page.locator('#rev-term option[value="1"]').textContent(),'السنة الأولى');
 // Every game card offers a lesson picker, including the three physical games and wall.
 await page.evaluate(()=>go('educational'));
 assert.equal(await page.locator('.edu-catalog [data-game-scope]').count(),17);
 await page.locator('[data-curriculum-track=academic]').click();
 assert.equal(await page.locator('#edu-unit option[value=s1_all]').textContent(),'جميع وحدات الفصل الدراسي الأول');
 await page.locator('[data-curriculum-track=btec]').click();
 await page.locator('#edu-lesson').selectOption('u01_l01');
 assert.equal(await page.locator('[data-game-scope="edu-0"]').inputValue(),'u01|u01_l01');
 await page.locator('[data-game-scope="arcade-0"]').selectOption('s1_u01|s1_u01_l01');
 assert.equal(await page.locator('#edu-unit').inputValue(),'s1_u01');
 assert.equal(await page.locator('#edu-lesson').inputValue(),'s1_u01_l01');
 assert.ok((await page.locator('.edu-catalog [data-game-scope]').evaluateAll(items=>items.map(el=>el.value))).every(x=>x==='s1_u01|s1_u01_l01'));
 await page.locator('[data-arcade="0"]').click();
 const arcade=page.locator('.arcade-dialog');
 assert.equal(await arcade.locator('[data-game-scope]').inputValue(),'s1_u01|s1_u01_l01');
 await arcade.locator('[data-game-scope]').selectOption('u01|u01_l01');
 assert.match(await arcade.locator('[data-count]').innerText(),/سؤال|أسئلة/);
 await arcade.locator('[data-ac=close]').click();
 await page.locator('.wall-catalog [data-page=wall]').click();
 await page.locator('#wall-unit').waitFor();
 assert.equal(await page.locator('#wall-unit').inputValue(),'s1_u01');
 assert.equal(await page.locator('#wall-lesson').inputValue(),'s1_u01_l01');
 await page.evaluate(()=>go('educational'));
 await page.locator('[data-game-scope="edu-4"]').selectOption('u01|u01_l01');
 assert.equal(await page.locator('#edu-lesson').inputValue(),'u01_l01');
 await page.locator('[data-edu=start][data-value="4"]').click();
 await page.locator('.edu-play').waitFor();
 const gameQuestion=await page.locator('.edu-play').getAttribute('data-question');
 assert.equal(await page.evaluate(id=>S.byId.get(id)?.lesson_id,gameQuestion),'u01_l01');
 await page.evaluate(()=>go('home'));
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
