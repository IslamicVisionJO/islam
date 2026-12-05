import {games,levels} from './core.mjs';
import {makeAudio} from './audio.mjs';

const missions={
 blocks:{title:'ورشة أبراج النور',objective:'أكمل صفوفًا متصلة',targets:[1,2,4],unit:'صفوف',reward:'تتباطأ القطع لتمنحك وقتًا إضافيًا.',tactic:'استخدم Z للتدوير العكسي و C للاحتفاظ بقطعة.'},
 space:{title:'قيادة الأسطول',objective:'أسقط سفن الأسطول',targets:[3,6,10],unit:'سفن',reward:'تتقوى أسلحتك وتحصل على حماية مؤقتة.',tactic:'تمحو نبضة الدفاع مقذوفات الخصم. تستعيد نبضة كل أربع سفن.'},
 bubbles:{title:'أعماق مدار اللآلئ',objective:'حرّر اللآلئ المتصلة',targets:[8,15,24],unit:'لآلئ',reward:'تجهز لؤلؤة شُعاعية ويعود عدّاد النزول إلى بدايته.',tactic:'يمكنك تبديل اللؤلؤة الحالية بالتالية مرة قبل كل طلقة.'},
 tiles:{title:'مسرح نبض المسارات',objective:'اضرب بلاطات متتالية',targets:[4,8,12],unit:'بلاطات',reward:'تستعيد حياة أو تحصل على درع حماية.',tactic:'أربع إصابات ممتازة متتالية تمنحك درعًا يمتص خطأ واحدًا.'}
};
const keyLabels={ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Space:'مسافة'};
export function runSolo(panel,host){
 const {settings,questions}=host,{game,level,duration}=settings;
 const life=new AbortController(),listeners={signal:life.signal},audio=makeAudio(host.muted,game);
 const mission=missions[game],target=mission.targets[['easy','medium','hard'].indexOf(level)];
 const engine=host.module.createGame({level,soloTools:true,rng:host.rng,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,lowQuality:!!host.lowQuality,sound:name=>audio.play(name)});
 const records=[],keys=new Map(),pointers=new Map();
 let phase='ready',prior='play',elapsed=0,lastCheckpoint=0,lastAsk=0,timeLeft=0,index=0,streak=0,best=0,raf=0,last=performance.now(),accumulator=0,closed=false;
 const initialVolume=Number.isFinite(host.volume)?Math.max(0,Math.min(1,host.volume)):.25;
 audio.set(initialVolume,!host.muted,!host.muted);
 let completedMission=false,correctCount=0;
 const cover=host.cover||new URL('covers/'+game+'.webp',import.meta.url).href;
 const id=globalThis.crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
 panel.innerHTML=`<header class="toolbar"><button data-action="pause">إيقاف مؤقت</button><h1>${games[game].title}</h1><b data-clock></b></header>
 <div class="arena"><div class="stage"><canvas width="360" height="480" tabindex="0" aria-label="لوحة اللعب"></canvas><div class="veil"></div></div>
 <aside class="cockpit"><div class="scoreline"><span>النقاط <strong data-score>0</strong></span><span>${levels[level]}</span></div>
 <section class="mission"><h2>${mission.objective}</h2><div><progress data-mission max="${target}" value="0"></progress><b data-progress>0 / ${target}</b></div></section><p class="tip"></p><div class="pad"></div><details><summary>الصوت</summary><label>مستوى الصوت<input data-volume type="range" min="0" max="100" value="${Math.round(initialVolume*100)}"></label><label ${game==='tiles'?'':'hidden'}><input type="checkbox" data-notes ${host.muted?'':'checked'}> نغمات البلاطات</label><label><input type="checkbox" data-fx ${host.muted?'':'checked'}> مؤثرات اللعب</label></details></aside></div>`;
 const $=s=>panel.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d'),veil=$('.veil');
 const clock=$('[data-clock]'),scoreNode=$('[data-score]'),progress=$('[data-mission]'),progressText=$('[data-progress]');
 const setText=(node,value)=>{if(node.textContent!==value)node.textContent=value;};
 function wake(){if(!raf&&!closed)raf=requestAnimationFrame(tick);}
 const button=(title,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=title;b.addEventListener('click',e=>{audio.play('click');fn(e);},{once:true});return b;};
 function overlay(title,text=''){veil.dataset.phase=phase;veil.hidden=false;veil.replaceChildren();const h=document.createElement('h2');h.textContent=title;veil.append(h);if(text){const p=document.createElement('p');p.textContent=text;veil.append(p);}}
 function resumePlay(){phase='play';accumulator=0;veil.hidden=true;last=performance.now();canvas.focus({preventScroll:true});wake();}
 function hold(action,source,down){
  if(down){if(phase!=='play'||keys.has(source))return;keys.set(source,action);engine.input(action,true);}
  else if(keys.has(source)){const a=keys.get(source);keys.delete(source);if(![...keys.values()].includes(a))engine.input(a,false);}
 }
 function release(){for(const key of [...keys.keys()])hold(null,key,false);pointers.clear();}
 function ask(){
  if(index>=questions.length){resumePlay();return;}release();phase='question';const q=questions[index];
  last=performance.now();wake();
  timeLeft={easy:35,medium:28,hard:22}[level];lastAsk=elapsed;
  overlay('تحدّي المعرفة',q.prompt);const options=document.createElement('div');options.className='answers';
  q.options.forEach((t,i)=>options.append(button('أبجد'[i]+' · '+t,()=>answer(i))));veil.append(options);
 }
 function answer(choice){
  if(phase!=='question')return;phase='feedback';const q=questions[index++],correct=choice===q.correct;
  records.push({q,choice,correct});streak=correct?streak+1:0;best=Math.max(best,streak);
  if(correct){correctCount++;engine.reward(game==='space'?0:index);}audio.play(correct?'correct':'wrong');
  overlay(correct?'✓ إجابة صحيحة':choice===null?'انتهى وقت السؤال':'✕ الإجابة الصحيحة',q.options[q.correct]);
  if(correct){const reward=document.createElement('strong');reward.className='reward';reward.textContent=mission.reward;veil.append(reward);}
  const reason=document.createElement('p');reason.textContent=q.explanation+' · ص '+q.pages.join('، ');veil.append(reason,button('متابعة اللعب',resumePlay));
  if(host.userId)veil.append(button('الإبلاغ عن السؤال',()=>{
   const input=document.createElement('textarea');input.maxLength=400;input.placeholder='ما الذي يحتاج إلى تصحيح؟';input.setAttribute('aria-label',input.placeholder);
   const status=document.createElement('small');const send=document.createElement('button');send.textContent='إرسال البلاغ';
   send.onclick=async()=>{if(input.value.trim().length<3){status.textContent='أضف وصفًا للمشكلة.';return;}send.disabled=true;try{await host.rpc('arcade_social',{p_action:'report',p_data:{question:q.id,note:input.value.trim()}});input.remove();send.remove();status.textContent='استُلم البلاغ.';}catch{status.textContent='تعذّر إرسال البلاغ.';send.disabled=false;}};
   veil.append(input,send,status);
  }));
 }
 function pause(){
  if(!['play','question'].includes(phase))return;prior=phase;phase='paused';release();
  const saved=[...veil.childNodes];overlay('الجولة متوقفة');
  veil.append(button('استئناف',()=>{last=performance.now();if(prior==='question'){phase='question';veil.dataset.phase=phase;veil.replaceChildren(...saved);wake();}else resumePlay();}),button('إنهاء الجولة',()=>finish('exit')));
 }
 function finish(reason){
  if(phase==='result'||closed)return;phase='result';release();cancelAnimationFrame(raf);
  const correct=records.filter(r=>r.correct).length,score=engine.score+correct*100,win=reason==='time'&&correct>0&&engine.score>0;
  const xp=reason==='exit'?0:Math.min(30,correct*3+Math.min(correct,Math.floor(engine.score/100)));
  const result={id,at:new Date().toISOString(),game,score,correct,answered:records.length,best,win,xp,mission:completedMission};
  audio.play(win?'win':'end');
  const summary=document.createElement('section');summary.className='debrief';summary.dataset.outcome=win?'win':'end';
  const poster=document.createElement('img');poster.src=cover;poster.alt='';summary.append(poster);panel.replaceChildren(summary);
  const body=document.createElement('div');summary.append(body);
  const add=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;body.append(el);return el;};
  add('h1',win?'فزت بالجولة':reason==='exit'?'أنهيت الجولة':'انتهت الجولة');add('p',`نقاط اللعب ${engine.score} · نقاط المعرفة ${correct*100} · المجموع ${score}`);
  add('p',`إجابات صحيحة ${correct} من ${records.length} · الدقة ${records.length?Math.round(correct/records.length*100):0}٪ · أفضل سلسلة ${best} · خبرة ${xp}`);
  add('p',mission.objective+' · '+Math.min(engine.missionProgress,target)+' / '+target+(completedMission?' · أُنجز الهدف':''));
  if(win&&best>=2&&!host.history().some(r=>r.game===game&&r.win&&r.best>=2))add('h2','إنجاز جديد · إتقان '+games[game].title);
  for(const {q} of records.filter(r=>!r.correct)){
   add('h3',host.lessons.find(l=>l.id===q.lesson)?.title||'مراجعة الدرس');add('p',q.prompt);add('p',q.options[q.correct]+' · '+q.explanation+' · ص '+q.pages.join('، '));
  }
  const status=add('p','جارٍ حفظ النتيجة…');Promise.resolve().then(()=>host.record(result)).then(()=>status.textContent='حُفظت نتيجة الجولة.').catch(()=>status.textContent='تعذّر حفظ النتيجة في هذا الحساب.');
  body.append(button('إعادة اللعب',host.onReplay));if(!host.offline)body.append(button('تحدَّ صديقًا',host.onFriend));body.append(button('العودة إلى الألعاب',host.close));
 }
 function tick(now){
  raf=0;if(closed||phase==='result')return;
  const delta=Math.max(0,(now-last)/1000);last=now;
  if(phase==='play'){
   accumulator+=Math.min(delta,.18);
   while(accumulator>=1/60&&phase==='play'){
    engine.step(1/60);accumulator-=1/60;elapsed+=1/60;
    const value=Math.min(engine.missionProgress,target);
    if(value!==progress.value){
      progress.value=value;setText(progressText,value+' / '+target);
      if(value===target&&!completedMission){completedMission=true;progress.closest('section').classList.add('complete');audio.play('level');}
    }
    if(engine.over||elapsed>=duration){finish(engine.over?'loss':'time');return;}
    if(engine.checkpoint>lastCheckpoint||(game!=='tiles'&&elapsed-lastAsk>=35)){
     lastCheckpoint=engine.checkpoint;lastAsk=elapsed;if(index<questions.length)ask();
    }
   }
   engine.draw(ctx,canvas.width,canvas.height);
  }else if(phase==='question'){timeLeft-=delta;if(timeLeft<=0)answer(null);}
  setText(clock,phase==='question'?'السؤال '+Math.max(0,Math.ceil(timeLeft))+' ث':Math.ceil(duration-elapsed)+' ث');
  setText(scoreNode,String(engine.score+100*correctCount));
  if(pulseButton){if(pulseButton.disabled!==(engine.pulses===0))pulseButton.disabled=engine.pulses===0;setText(pulseButton.firstChild,'نبضة دفاع ('+engine.pulses+')');}
  if(phase==='play'||phase==='question')wake();
 }
 let pulseButton;
 $('.tip').textContent=mission.tactic;
 for(const action of engine.controls){
  const b=document.createElement('button');b.textContent=action.label;b.title=action.key;b.type='button';const key=document.createElement('kbd');key.textContent=keyLabels[action.key]||action.key.replace('Key','');b.append(key);
  if(action.action==='pulse')pulseButton=b;
  b.onclick=e=>{if(e.detail===0&&phase==='play'){hold(action.action,b,true);hold(null,b,false);}};
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);hold(action.action,e.pointerId,true);};
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>hold(null,e.pointerId,false);$('.pad').append(b);
 }
 function point(e){const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(.9999,(e.clientX-r.left)/r.width)),y:(e.clientY-r.top)/r.height};}
 canvas.onpointerdown=e=>{if(phase!=='play')return;e.preventDefault();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,true);
  if(game==='tiles')hold('lane'+Math.floor(point(e).x*4),e.pointerId,true);if(game==='bubbles')engine.input('aim',point(e));};
 canvas.onpointermove=e=>{if(game==='bubbles'&&phase==='play')engine.input('aim',point(e));};
 canvas.onpointerup=e=>{if(game==='bubbles'&&phase==='play'&&pointers.has(e.pointerId)){engine.input('aim',point(e));engine.input('shoot',true);engine.input('shoot',false);}hold(null,e.pointerId,false);pointers.delete(e.pointerId);};
 canvas.onpointercancel=e=>{hold(null,e.pointerId,false);pointers.delete(e.pointerId);};
 for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
  const target=e.composedPath()[0];
  if(type==='keydown'&&(target.closest?.('input,textarea,select')||target.closest?.('button,summary')&&['Space','Enter'].includes(e.code)))return;
  const action=engine.controls.find(c=>c.key===e.code);if(!action||phase!=='play')return;e.preventDefault();if(!e.repeat)hold(action.action,e.code,type==='keydown');
 },listeners);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();},listeners);
 window.addEventListener('blur',pause,listeners);
 $('[data-action=pause]').onclick=pause;
 panel.addEventListener('input',()=>{if($('[data-volume]'))audio.set(+$('[data-volume]').value/100,$('[data-notes]').checked,$('[data-fx]').checked);},listeners);
 engine.draw(ctx,canvas.width,canvas.height);overlay(mission.title,games[game].tip);
 const art=document.createElement('img');art.src=cover;art.alt='';art.className='stage-poster';veil.prepend(art);
 const goal=document.createElement('strong');goal.textContent=mission.objective+' · '+target+' '+mission.unit;veil.append(goal);
 const briefing=document.createElement('p');briefing.textContent=mission.tactic+' للفوز، اصمد حتى النهاية واجمع نقاط لعب وأجب إجابة صحيحة.';veil.append(briefing);
 veil.append(button('ابدأ اللعب',()=>{audio.unlock();audio.play('start');ask();}));
 setText(clock,duration+' ث');
 return ()=>{closed=true;life.abort();release();cancelAnimationFrame(raf);audio.close();};
}
