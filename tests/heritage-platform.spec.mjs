import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const base='http://127.0.0.1:4173/islam/';
const fixture=await readFile('tests/fixtures/authorized-account.js','utf8');
const browser=await chromium.launch({args:['--no-sandbox']});
const errors=[];
try{
 const ctx=await browser.newContext({viewport:{width:1366,height:900},reducedMotion:'reduce'});
 await ctx.route('**/*',async route=>{
  if(new URL(route.request().url()).origin!==new URL(base).origin)return route.abort();
  if(route.request().resourceType()!=='document')return route.continue();
  const response=await route.fetch();
  return route.fulfill({response,body:(await response.text()).replace('startApplication();',fixture+'\nstartApplication();')});
 });
 const page=await ctx.newPage();page.on('pageerror',e=>errors.push(e.message));
 const release=await (await ctx.request.get(base+'release.json')).json();
 assert.equal(release.theme,'heritage');
 if(process.env.GITHUB_SHA)assert.equal(release.sourceCommit,process.env.GITHUB_SHA);
 await page.goto(base);await page.waitForFunction(()=>S.ready);
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.heritage),'true');
 assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(10, 33, 27)');
 const colors=await page.evaluate(()=>{
  const root=getComputedStyle(document.documentElement);
  return Object.fromEntries(['bg','panel','panel2','side','fg','sub','muted','gold','brand-accent','line','heritage-action','heritage-ink','gold2'].map(key=>[key,root.getPropertyValue('--'+key).trim()]));
 });
 const lum=h=>{const a=h.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return a[0]*.2126+a[1]*.7152+a[2]*.0722;};
 const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
 for(const bg of ['bg','panel','panel2','side'])for(const fg of ['fg','sub','muted','gold','brand-accent'])assert.ok(contrast(colors[bg],colors[fg])>=4.5,bg+'/'+fg);
 for(const bg of ['bg','panel','panel2','side'])assert.ok(contrast(colors[bg],colors.line)>=3);
 assert.ok(contrast(colors['heritage-action'],colors.fg)>=4.5);
 assert.ok(contrast(colors.gold2,colors['heritage-ink'])>=4.5);
 for(const sel of ['.brand .platform-wordmark','.dashboard-hero .platform-wordmark','.site-footer .platform-wordmark'])assert.deepEqual(await page.locator(sel+' .brand-accent').allTextContents(),['مية','مية']);
 const primary=await page.locator('.dashboard-hero .btn-gold').first().evaluate(el=>{const s=getComputedStyle(el);return {bg:s.backgroundImage,fg:s.color};});
 assert.match(primary.bg,/linear-gradient/);assert.equal(primary.fg,'rgb(23, 40, 30)');
 await page.locator('.home-hero-banner img').evaluate(img=>img.decode());
 assert.ok(await page.locator('.home-hero-banner img').evaluate(img=>img.naturalWidth===Number(img.getAttribute('width'))&&img.naturalHeight===Number(img.getAttribute('height'))));
 for(const width of [360,768,1366]){
  await page.setViewportSize({width,height:900});
  for(const route of ['home','learning','units','educational','challenges','online','ranking','stats','achievements','settings','about','knowledge']){
   await page.evaluate(route=>{if(route==='learning')Learning.catalog();else if(route==='units')Learning.questionsCatalog();else go(route);},route);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+route+' at '+width);
   assert.equal(await page.evaluate(()=>document.documentElement.dataset.heritage),'true');
  }
  await page.evaluate(()=>go('home'));
  const image=await page.locator('.home-hero-banner img').evaluate(img=>({ratio:img.getBoundingClientRect().width/img.getBoundingClientRect().height,native:img.naturalWidth/img.naturalHeight}));
  assert.ok(Math.abs(image.ratio-image.native)<.035);
 }
 await page.evaluate(()=>go('settings'));
 assert.equal(await page.locator('#setting-theme').inputValue(),'heritage');
 await page.locator('#setting-theme').selectOption('light');
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'light');
 await page.locator('#setting-theme').selectOption('dark');
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),'dark');
 await page.locator('#setting-theme').selectOption('heritage');
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.heritage),'true');
 await page.evaluate(()=>{S.settings.backgroundColor='#10b982';render();});
 assert.equal(await page.evaluate(()=>document.documentElement.dataset.emerald),'true');
 await page.evaluate(()=>{S.settings.backgroundColor='';S.settings.sidebarColor='#ffffff';render();});
 assert.equal(await page.locator('.sidebar').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(255, 255, 255)');
 await page.evaluate(()=>{S.settings.sidebarColor='';render();});
 assert.deepEqual(errors,[]);
 console.log('PASS heritage default, token contrasts, banner proportions, wordmark, responsive pages, legacy and custom themes (synthetic account)');
}finally{await browser.close();}
