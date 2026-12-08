import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const base='http://127.0.0.1:4173/islam/';
const fixture=await readFile('tests/fixtures/authorized-account.js','utf8');
const browser=await chromium.launch({args:['--no-sandbox']});
try{
 const context=await browser.newContext({viewport:{width:390,height:844}});
 const fake=fixture+String.raw`
 __authorizedAccountFixture.identity.isAdmin=true;
 const fixtureVideos=[];
 Auth.platformRpc=async(name,args={})=>{
  if(name==='lesson_video_list')return fixtureVideos.filter(x=>args.p_manage||x.published);
  if(name==='lesson_video_save'){fixtureVideos.push({id:'video-1',lesson_id:args.p_lesson,title:args.p_title,path:args.p_path,published:args.p_published});return 'video-1';}
  if(name==='lesson_video_delete'){return fixtureVideos.splice(0,1)[0]?.path;}
  if(name==='platform_leaderboard')return {top:[{rank:1,name:'طالب الاختبار',games:20,challenges:10,points:30}],me:{rank:1,games:20,challenges:10,points:30}};
  if(name==='platform_credit_answers')return 10;
 };
 Auth.steamUploadVideo=async(file,progress,bucket)=>{if(bucket!=='lesson-videos')throw Error('wrong bucket');progress(100);return '00000000-0000-4000-8000-000000000042/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.mp4';};
 Auth.steamVideoUrl=async()=>location.origin+'/islam/videos/first-btec/s1_u01_l01.mp4';
 Auth.steamRemoveVideos=async()=>{};
 `;
 await context.route('**/*',async route=>{
  if(new URL(route.request().url()).origin!==new URL(base).origin)return route.abort();
  if(route.request().resourceType()!=='document')return route.continue();
  const response=await route.fetch();return route.fulfill({response,body:(await response.text()).replace('startApplication();',fake+'\nstartApplication();')});
 });
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await page.waitForFunction(()=>S.ready);
 await page.evaluate(()=>Learning.catalog());
 const form=page.locator('#lesson-video-editor');await form.waitFor();
 assert.ok(await page.evaluate(()=>document.querySelector('.lesson-video-manager').compareDocumentPosition(document.querySelector('.learning-tracks'))&Node.DOCUMENT_POSITION_FOLLOWING));
 await form.locator('[name=lesson]').selectOption('s1_u01_l01');
 await form.locator('[name=title]').fill('فيديو الاختبار');
 await form.locator('[name=video]').setInputFiles({name:'test.mp4',mimeType:'video/mp4',buffer:Buffer.from('fixture')});
 await form.locator('[type=submit]').click();
 await page.getByText('فيديو الاختبار',{exact:true}).waitFor();
 await page.evaluate(()=>Learning.open('s1_u01_l01','video','academic'));
 await page.locator('[data-lesson-videos] h3').filter({hasText:'فيديو الاختبار'}).waitFor();
 await page.locator('[data-lesson-video=play]').click();
 assert.ok(await page.locator('[data-lesson-videos] video').isVisible());
 await page.evaluate(()=>go('ranking'));await page.getByText('طالب الاختبار',{exact:true}).waitFor();
 assert.match(await page.locator('.platform-rank-metrics').innerText(),/٣٠|30/);
 await page.evaluate(()=>Learning.catalog());await page.locator('[data-lesson-video=delete]').waitFor();
 page.once('dialog',d=>d.accept());await page.locator('[data-lesson-video=delete]').click();await page.getByText('لا توجد فيديوهات مضافة بعد.').waitFor();
 await page.evaluate(()=>{__authorizedAccountFixture.identity.isAdmin=false;Learning.catalog();});assert.equal(await page.locator('#lesson-video-editor').count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS teacher video editor, video display, leaderboard and non-admin restriction (mock RPC/storage)');
}finally{await browser.close();}
