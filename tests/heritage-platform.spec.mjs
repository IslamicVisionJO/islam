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
 assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(51, 65, 85)');
 assert.equal(await page.locator('.sidebar').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(31, 41, 55)');
 assert.equal(await page.locator('.topbar').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(51, 65, 85)');
 assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundImage),'none');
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
  for(const route of ['home','learning','units','educational','challenges','online','ranking','stats','achievements','settings','pages','about','knowledge']){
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
 assert.equal(await page.locator('.sidebar').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(31, 41, 55)');
 assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(51, 65, 85)');
 // Check the actual color reset controls without overwriting saved custom choices.
 await page.evaluate(()=>go('home'));
 await page.locator('.topbar [data-action=colors-toggle]').click();
 await page.locator('[data-action=colors-target][data-target=backgroundColor]').click();
 await page.locator('[data-action=color-preset][data-target=backgroundColor][data-color="#0000ff"]').click();
 await page.waitForFunction(()=>S.settings.backgroundColor==='#0000ff'&&getComputedStyle(document.body).backgroundColor==='rgb(0, 0, 255)');
 assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),'rgb(0, 0, 255)');
 await page.locator('[data-action=colors-reset][data-target=backgroundColor]').click();
 await page.waitForFunction(()=>S.settings.backgroundColor===''&&getComputedStyle(document.body).backgroundColor==='rgb(51, 65, 85)');
 await page.locator('[data-action=colors-target][data-target=sidebarColor]').click();
 await page.locator('[data-action=color-preset][data-target=sidebarColor][data-color="#ffffff"]').click();
 await page.waitForFunction(()=>S.settings.sidebarColor==='#ffffff'&&getComputedStyle(document.querySelector('.sidebar')).backgroundColor==='rgb(255, 255, 255)');
 await page.locator('[data-action=colors-reset][data-target=sidebarColor]').click();
 await page.waitForFunction(()=>S.settings.sidebarColor===''&&getComputedStyle(document.querySelector('.sidebar')).backgroundColor==='rgb(31, 41, 55)');
 await page.locator('[data-action=colors-close]').click();
 // Islamic geometry remains visible in every palette without changing the chosen background.
 const cssRGB=hex=>'rgb('+hex.slice(1).match(/../g).map(n=>parseInt(n,16)).join(', ')+')';
 for(const variant of [
  {theme:'light',backgroundColor:'',sidebarColor:''},
  {theme:'dark',backgroundColor:'',sidebarColor:''},
  {theme:'heritage',backgroundColor:'#10b982',sidebarColor:'#102a24'},
  {theme:'heritage',backgroundColor:'#ffffff',sidebarColor:'#ffffff'},
  {theme:'heritage',backgroundColor:'#000000',sidebarColor:'#000000'},
  {theme:'heritage',backgroundColor:'#0000ff',sidebarColor:'#ffffff'},
  {theme:'heritage',backgroundColor:'#ff0000',sidebarColor:'#0000ff'}
 ]){
  await page.evaluate(v=>{Object.assign(S.settings,v);go('home');},variant);
  const actual=await page.evaluate(()=>{
   const style=sel=>getComputedStyle(document.querySelector(sel));
   return {page:style('body').backgroundColor,menu:style('.sidebar').backgroundColor,
    sidebarPattern:style('.sidebar .brand').backgroundImage,
    heroPattern:getComputedStyle(document.querySelector('.dashboard-hero'),'::before').backgroundImage,
    footerBorder:style('.site-footer').borderTopWidth};
  });
  if(variant.backgroundColor)assert.equal(actual.page,cssRGB(variant.backgroundColor));
  if(variant.sidebarColor)assert.equal(actual.menu,cssRGB(variant.sidebarColor));
  assert.match(actual.sidebarPattern,/data:image\/svg\+xml/);
  assert.match(actual.heroPattern,/data:image\/svg\+xml/);
  assert.notEqual(actual.footerBorder,'0px');
  await page.evaluate(()=>Learning.questionsCatalog());
  const tracks=page.locator('.learning-tracks .panel');
  assert.equal(await tracks.count(),2);
  assert.match(await tracks.first().evaluate(el=>getComputedStyle(el).backgroundImage),/data:image\/svg\+xml/);
  await page.evaluate(()=>go('educational'));
  assert.match(await page.locator('.edu-catalog>article').first().evaluate(el=>getComputedStyle(el).backgroundImage),/data:image\/svg\+xml/);
  await page.setViewportSize({width:390,height:844});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.notEqual(await page.locator('.mobile-bottom').evaluate(el=>getComputedStyle(el).borderTopWidth),'0px');
  await page.setViewportSize({width:1366,height:900});
 }
 // Real sidebar navigation on desktop and phone, plus an external link activation.
 await page.evaluate(()=>{Object.assign(S.settings,{theme:'heritage',backgroundColor:'',sidebarColor:''});go('home');});
 const nav=page.locator('.sidebar [data-page=pages]');
 await nav.click();
 assert.equal(await nav.getAttribute('aria-current'),'page');
 assert.equal(await page.locator('#main-content h1').innerText(),'الصفحات');
 const channels=page.locator('.platform-page-link');
 assert.equal(await channels.count(),2);
 const links=[
  ['platform-youtube-title','https://www.youtube.com/@Moh.Tomaizi/videos'],
  ['platform-facebook-title','https://web.facebook.com/profile.php?id=100092460671841']
 ];
 for(const [id,url] of links){
  const channel=channels.filter({has:page.locator('#'+id)});
  assert.equal(await channel.getAttribute('href'),url);
  assert.equal(await channel.getAttribute('target'),'_blank');
  assert.match(await channel.getAttribute('rel'),/noopener/);
  assert.match(await channel.getAttribute('rel'),/noreferrer/);
  // Stub only the external response; verify actual browser navigation.
  await ctx.route(u=>u.href===url,route=>route.fulfill({contentType:'text/html',body:'<title>External link test</title>'}));
  const opened=ctx.waitForEvent('page');
  await channel.click();
  const external=await opened;await external.waitForURL(url);await external.close();
 }
 await page.evaluate(()=>go('home'));
 await page.setViewportSize({width:390,height:844});
 await page.locator('.mobile-menu').click();
 await nav.click();
 assert.equal(await page.locator('#main-content h1').innerText(),'الصفحات');
 for(const channel of await channels.all())assert.ok(await channel.isVisible());
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 assert.equal(await page.evaluate(()=>S.menuOpen),false);
 // All offered colors: check real computed text against its actual surface.
 await page.setViewportSize({width:1366,height:900});
 const failures=await page.evaluate(()=>{
  const saved={...S.settings},failures=[];
  function luminance(value){const rgb=value.match(/[0-9.]+/g).slice(0,3).map(Number).map(n=>n/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;}
  function ratio(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
  function check(el,bg,label){if(!el)return;const fg=getComputedStyle(el).color;if(ratio(fg,bg)<4.5)failures.push({label,fg,bg,ratio:ratio(fg,bg)});}
  function bg(el){return getComputedStyle(el).backgroundColor;}
  try{
   go('pages');
   for(const theme of ['heritage','light','dark']){
    for(const color of ['',...BACKGROUND_PRESETS]){
     Object.assign(S.settings,{theme,backgroundColor:color,sidebarColor:''});applyAppearance();
     const sidebar=document.querySelector('.sidebar'),group=sidebar.querySelector('.nav-group summary');
     check(group,bg(sidebar),theme+'/'+color+' default menu summary');
     check(sidebar.querySelector('.brand b'),bg(sidebar),theme+'/'+color+' default menu brand');
     check(document.querySelector('main h1'),bg(document.body),theme+'/'+color+' page title');
     check(document.querySelector('.heading .eyebrow'),bg(document.body),theme+'/'+color+' section label');
    }
    for(const color of BACKGROUND_PRESETS){
     Object.assign(S.settings,{theme,backgroundColor:'#ffffff',sidebarColor:color});applyAppearance();
     const sidebar=document.querySelector('.sidebar'),active=sidebar.querySelector('.nav-item.active'),inactive=sidebar.querySelector('.nav-item:not(.active)');
     for(const el of sidebar.querySelectorAll('.nav-group summary,.brand b,.brand span,.nav-item:not(.active)'))check(el,bg(sidebar),theme+'/'+color+' custom menu '+el.textContent);
     check(active,bg(active),theme+'/'+color+' active menu');
     check(sidebar.querySelector('.brand-accent'),bg(sidebar),theme+'/'+color+' menu wordmark');
     const mobile=document.querySelector('.mobile-bottom'),mobileActive=mobile.querySelector('button.active');
     for(const el of mobile.querySelectorAll('button:not(.active)'))check(el,bg(mobile),theme+'/'+color+' mobile navigation');
     if(mobileActive)check(mobileActive,bg(mobileActive),theme+'/'+color+' mobile active');
    }
   }
  }finally{Object.assign(S.settings,saved);render();}
  return failures;
 });
 assert.deepEqual(failures,[]);
 assert.deepEqual(errors,[]);
 console.log('PASS heritage default, token contrasts, banner proportions, wordmark, responsive pages, legacy and custom themes (synthetic account)');
}finally{await browser.close();}
