/** Local arcade practice, unranked realtime friend rooms and server-verified ranked knowledge rounds. */
const ArcadeGames=(()=>{
 const games=[
  {name:'تحدي المكعبات',desc:'اختر مكان القطعة ثم أجب لتثبيت الهبوط',icon:'🧩'},
  {name:'غزاة الفضاء',desc:'احمِ مركبتك بالإجابات: أرواح ودروع مقابل عقوبات',icon:'🚀'},
  {name:'تحدي الفقاعات',desc:'صوّب ثم أجب لإطلاق الفقاعة؛ الخطأ ينزل صفًا',icon:'🫧'},
 ];
 const colors=['#2dd4bf','#60a5fa','#fbbf24','#f472b6','#a78bfa','#fb7185','#a3e635'];
 const shapes=[[[1,1,1,1]],[[1,1],[1,1]],[[0,1,0],[1,1,1]],[[1,0,0],[1,1,1]],[[0,0,1],[1,1,1]],[[0,1,1],[1,1,0]],[[1,1,0],[0,1,1]]];
 const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
 const eligible=bank=>bank.filter(q=>q.type==='multiple_choice'&&q.payload?.options?.length===4&&q.payload.options.some(o=>o.id===q.answer?.option_id)&&!q.review?.excluded&&q.review?.answer_checked===true&&q.review?.source_checked===true&&q.source?.printed_pages?.length);
 function cards(bank,unit,lesson,scopePicker=()=> ''){const n=new Set([...eligible(bank).map(q=>q.id),...(typeof ARCADE_QUESTIONS==='undefined'?[]:ARCADE_QUESTIONS).filter(q=>(unit==='all'?!q.lesson.startsWith('s1_'):unit==='s1_all'?q.lesson.startsWith('s1_'):q.lesson.split('_l')[0]===unit)&&(lesson==='all'||q.lesson===lesson)).map(q=>q.id)]).size;return games.map((g,i)=>'<article class="surface panel">'+Arcade.cover('practice-'+i)+'<h2>'+g.name+'</h2><p>'+g.desc+'</p><p>فردي وأونلاين • '+n+' سؤال متاح وفق النطاق</p>'+scopePicker('arcade-'+i,unit,lesson)+'<button class="btn btn-gold" data-arcade="'+i+'" data-unit="'+e(unit)+'" data-lesson="'+e(lesson)+'" ' +''+ '>ابدأ اللعب</button><button class="btn btn-outline" data-arcade-online="'+i+'" data-unit="'+e(unit)+'" data-lesson="'+e(lesson)+'">تحدَّ صديقك أونلاين</button><p class="muted">للتنافس على الترتيب العام اختر جولة فردية مصنفة؛ المواجهة المباشرة تحتسب نقاط اللعب داخل الجولة فقط.</p></article>').join('');}
 let closeActive=null;
 function launch(kind,unit,lesson,initialMode='solo'){
  if(closeActive||!games[kind])return;
  const shared=(typeof ARCADE_QUESTIONS==='undefined'?[]:ARCADE_QUESTIONS).map(q=>({
   id:q.id,rankKey:'arcade:'+q.id,unit_id:q.lesson.split('_l')[0],lesson_id:q.lesson,difficulty:q.level,prompt:q.prompt,
   payload:{options:q.options.map((text,i)=>({id:String(i),text}))},answer:{option_id:String(q.correct)},
   explanation:q.explanation,source:{printed_pages:q.pages}
  }));
  function scopedBank(){
   const scopedQuestions=eligible(EducationalContent.pool(S.valid.filter(q=>(!firstScope(q.lesson_id)||q.delivery_allocation==='games_challenges')&&isStandaloneGameQuestion(q)),unit,lesson));
   const bank=[],ids=new Set(),stems=new Set();
   for(const q of [...EducationalContent.pool(shared,unit,lesson),...scopedQuestions]){
    if(!ids.has(q.id)&&!stems.has(q.prompt)){bank.push(q);ids.add(q.id);stems.add(q.prompt);}
   }
   return bank;
  }
  let bank=scopedBank();
  const d=document.createElement('dialog');
  d.className='arcade-dialog practice-'+['blocks','space','pearls','rhythm'][kind]; d.dir='rtl'; d.setAttribute('aria-label',games[kind].name);
  d.innerHTML='<style>.arcade-dialog{background:#111c30;color:#f8fafc;border:1px solid #48647c;border-radius:20px;width:min(96vw,650px);max-height:94dvh;padding:16px;box-sizing:border-box;overflow:auto;font-family:inherit}.arcade-dialog::backdrop{background:#020617d9}.arcade-dialog *{box-sizing:border-box}.arcade-dialog header,.arcade-dialog .arcade-controls,.arcade-dialog .arcade-stats{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.arcade-dialog h2{margin:0;font-size:1.25rem}.arcade-dialog canvas{display:block;max-width:100%;width:auto;max-height:52dvh;margin:10px auto;background:#071322;border:1px solid #526780;border-radius:12px;touch-action:none}.arcade-dialog button,.arcade-dialog select{background:#243951;color:#fff;border:1px solid #71869e;border-radius:10px;padding:10px 12px;font:inherit;min-height:44px;cursor:pointer}.arcade-dialog button:focus-visible,.arcade-dialog select:focus-visible{outline:3px solid #fbbf24;outline-offset:2px}.arcade-dialog .arcade-primary{background:#0f766e;color:white}.arcade-dialog .arcade-q{background:#1e293b;color:#f8fafc;padding:16px;border-radius:12px;margin:10px 0}.arcade-dialog .arcade-q button{display:block;width:100%;text-align:right;margin:8px 0;background:#334155;color:#f8fafc;line-height:1.65}.arcade-dialog .arcade-q .correct{background:#14532d;color:#dcfce7}.arcade-dialog .arcade-q .wrong{background:#7f1d1d;color:#fee2e2}.arcade-dialog [hidden]{display:none!important}.arcade-dialog .arcade-controls{justify-content:center;direction:ltr}.arcade-dialog p{line-height:1.65;margin:8px 0}.arcade-dialog .arcade-stats{font-variant-numeric:tabular-nums;color:#e2e8f0}</style><header><h2>'+games[kind].name+'</h2><button data-ac="close" aria-label="إغلاق">✕</button></header><section data-setup><p>'+games[kind].desc+'. أجب عن أسئلة الكتاب لتحصل على نقاط وقدرات مساعدة.</p><label>المستوى <select data-level><option value="easy">سهل</option><option value="medium">متوسط</option><option value="hard">صعب</option></select></label><p data-count></p><label>وضع اللعب <select data-mode><option value="solo">فردي</option><option value="ranked">فردي مصنّف (نقاط الموقع)</option><option value="random">البحث عن منافس</option><option value="host">إنشاء غرفة صديق</option><option value="join">الانضمام لغرفة صديق</option></select></label><label data-code-label hidden>رمز الغرفة <input data-code maxlength="32" dir="ltr" autocomplete="off" style="max-width:100%;padding:10px;color:#fff;background:#243951;border:1px solid #71869e;border-radius:8px"></label><p data-room-status role="status"></p><button data-ac="copy" hidden>دعوة صديق بالرمز</button><button data-ac="start" class="arcade-primary">ابدأ الجولة</button></section><section data-play hidden><div class="arcade-stats"><span data-score></span><span data-health></span><span data-time></span><span data-scope-label></span><span data-peer></span></div><canvas width="320" height="440" aria-label="لوحة اللعبة"></canvas><div data-question class="arcade-q" hidden></div><div class="arcade-controls"><button data-ac="left" aria-label="يسار">◀</button><button data-ac="right" aria-label="يمين">▶</button><button data-ac="up" aria-label="تدوير أو إطلاق">↑</button><button data-ac="down" aria-label="إسقاط أو إطلاق">↓</button><button data-ac="pause" aria-label="إيقاف أو استئناف">⏸</button><button data-ac="sound" aria-pressed="false">الصوت: مغلق</button><button data-ac="finish" aria-label="إنهاء الجولة">إنهاء</button></div><p data-help></p></section><section data-result hidden></section>';
  if(typeof Educational!=='undefined'&&Educational.scopePicker)d.querySelector('[data-setup] p').insertAdjacentHTML('afterend',Educational.scopePicker('arcade-dialog',unit,lesson));
  const guidance=[
   'حرّك ودوّر القطعة واختر موقع الظل، ثم اضغط إسقاط. الصحيح يثبّت القطعة في المكان المختار؛ الخطأ يغيّر مكانها إلى عمود صالح آخر، أو يضيف عقوبة إذا تعذر ذلك.',
   'تحرّك وأطلق بالمسافة. الإجابة الصحيحة تمنح حياة إضافية (حتى 5) ودرعًا مؤقتًا وسلاحًا أسرع. الخطأ يجمّد التحكم 3 ثوانٍ ويفقدك فرصة.',
   'المس الهدف أو اضبط الزاوية بالأسهم ثم اضغط إطلاق. أجب عن السؤال: الصحيح يطلق الفقاعة باتجاه الهدف، والخطأ يمنع الإطلاق وينزل صفًا كاملًا.',
   'انتظر وصول البلاطة إلى الشريط المضيء ثم المس مسارها أو اضغط D F J K. إصابة مركز الشريط ترفع نقاط السلسلة.'
  ];
  d.querySelector('[data-setup] p').textContent=guidance[kind];
  document.body.append(d);
  const $=s=>d.querySelector(s),canvas=$('canvas'),ctx=canvas.getContext('2d'),qbox=$('[data-question]'),level=$('[data-level]');
  const scopeToken=storageScope();
  let active=false,paused=false,ended=false,raf=0,last=0,acc=0,elapsed=0,nextQ=12,score=0,correct=0,wrong=0,health=3,questions=[],qi=0,current=null,answered=false,state=null,speed=1,particles=[],keys=new Set(),audio=null,soundEnabled=!!S.settings?.sounds,actionPending=null,questionDeadline=0,questionClock=null,roundVersion=2;
  const W=320,H=440,MAX_TIME=180;
  let ticketCode=null,helloRetry=0,wasHost=false;
  let room=null,peer=null,roomEpoch=0,roomTimer=0,lastSend=0,roomCode='',roomReady=false,roundSeed=null,roundStart=0,roundEndLocal=0,random=Math.random;
  let countdownFrame=0,reconnectTimer=0,helloAt=0,lastPeerScore=0,peerFinished=false;
  const playerId=crypto.randomUUID();
  const mode=$('[data-mode]'),status=$('[data-room-status]'),scopeSelect=typeof Educational!=='undefined'&&Educational.scopePicker?$('[data-game-scope]'):null;
  function lockSetup(lock){mode.disabled=level.disabled=lock;if(scopeSelect)scopeSelect.disabled=lock;}
  scopeSelect?.addEventListener('change',()=>{if(active||scopeSelect.disabled)return;const next=Educational.parseScope(scopeSelect.value);if(!next)return;unit=next.unit;lesson=next.lesson;bank=scopedBank();status.textContent='';count();});
  let rankSession=null,rankStarting=false,rankPending=false,closed=false;
  const rankRpc=(name,args)=>Auth.platformRpc('platform_arcade_'+name,args);
  function closeRank(){const sid=rankSession;rankSession=null;if(sid)void rankRpc('end',{p_session:sid}).catch(()=>{});}
  async function startRank(){if(rankStarting||active||closed)return;rankStarting=true;lockSetup(true);$('[data-ac="start"]').disabled=true;status.textContent='جارٍ بدء جولة مصنّفة…';try{const sid=await rankRpc('start',{p_game:kind,p_unit:unit,p_lesson:lesson,p_level:level.value});if(closed||scopeToken!==storageScope()){void rankRpc('end',{p_session:sid}).catch(()=>{});return;}if(!sid)throw Error('تعذر بدء الجولة المصنفة.');rankSession=sid;start();}catch(err){if(!closed){status.textContent=err.message||'سجّل الدخول وتحقق من اتصال الخادم.';lockSetup(false);}}finally{rankStarting=false;if(!closed&&!active)count();}}
  function seeded(seed){let n=seed>>>0;return ()=>{n=(Math.imul(1664525,n)+1013904223)>>>0;return n/4294967296;};}
  function deterministic(a,rng){a=a.slice();for(let i=a.length-1;i>0;i--){let j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  function selection(){return bank.filter(q=>q.difficulty===level.value).sort((a,b)=>a.id.localeCompare(b.id));}
  function signature(){let h=Math.imul(2166136261^roundVersion,16777619);for(const ch of unit+'|'+lesson)h=Math.imul(h^ch.charCodeAt(0),16777619);for(const q of selection())for(const ch of q.id+'|'+q.prompt+'|'+q.answer.option_id+'|'+q.payload.options.map(o=>o.id+':'+o.text).join('|'))h=Math.imul(h^ch.charCodeAt(0),16777619);return (h>>>0).toString(16);}
  function send(type,extra={}){if(!room||!roomReady)return;room.channel.send({type:'broadcast',event:'arcade',payload:{type,from:playerId,...extra}}).catch(()=>{});}
  function dropRoom(){roomEpoch++;clearTimeout(helloRetry);if(ticketCode){void Auth.arcadeRpc('practice_opponent',{p_kind:kind,p_scope:'',p_cancel:ticketCode}).catch(()=>{});ticketCode=null;}clearTimeout(roomTimer);clearTimeout(reconnectTimer);cancelAnimationFrame(countdownFrame);if(room){send('leave');const old=room;room=null;old.remove(old.channel).catch(()=>{});}roomReady=false;peer=null;roundSeed=null;roundStart=0;roundEndLocal=0;random=Math.random;peerFinished=false;lastPeerScore=0;}
  function roomFailure(message){dropRoom();status.textContent=message;count();$('[data-ac="copy"]').hidden=true;lockSetup(false);}
  function scheduleRound(seed,startAt,localStart=startAt){
   if(active||ended||roundStart)return;
   roundSeed=seed;roundStart=startAt;roundEndLocal=localStart+MAX_TIME*1000;clearTimeout(roomTimer);
   function tick(){
    const seconds=Math.max(0,Math.ceil((localStart-Date.now())/1000));
    const message='تم الاتصال • تبدأ الجولة خلال '+seconds;
    if(status.textContent!==message)status.textContent=message;
    if(seconds>0)countdownFrame=requestAnimationFrame(tick);
   }
   tick();
   roomTimer=setTimeout(()=>{
    cancelAnimationFrame(countdownFrame);
    if(roomReady&&peer)start();else roomFailure('انقطع الاتصال قبل إشارة البداية.');
   },Math.max(0,localStart-Date.now()));
  }
  function progress(){send('progress',{score,correct,answered:correct+wrong});}
  function showPeer(message){
   $('[data-peer]').textContent=message;
   const outcome=$('[data-peer-result]');if(outcome)outcome.textContent=message;
  }
  async function connectRoom(replayCode){
   if(room)return;
   let host=mode.value==='host',code=replayCode||(host?crypto.randomUUID().replaceAll('-',''):$('[data-code]').value.trim().toLowerCase());
   if(mode.value==='random'){
    const request=++roomEpoch;lockSetup(true);$('[data-ac="start"]').disabled=true;
    try{const ticket=await Auth.arcadeRpc('practice_opponent',{p_kind:kind,p_scope:signature()+'/'+level.value});
     if(request!==roomEpoch)return;host=ticket.host;code=ticket.code;ticketCode=code;
    }catch{if(request===roomEpoch)roomFailure('تعذر ربطك بمنافس. تحقق من تسجيل الدخول وتفعيل خدمة البحث.');return;}
   }
   if(!/^[a-f0-9]{32}$/.test(code)){status.textContent='أدخل رمزًا صحيحًا مكونًا من 32 حرفًا.';return;}
   const epoch=++roomEpoch;roomCode=code;wasHost=host;status.textContent='جارٍ الاتصال…';
   lockSetup(true);$('[data-ac="start"]').disabled=true;
   function receive({payload:m}){
    if(epoch!==roomEpoch||!m||typeof m.from!=='string'||m.from===playerId)return;
    if(m.type==='hello'&&host&&!peer&&!active&&!roundStart){
     if(m.kind!==kind||m.unit!==unit||m.lesson!==lesson||m.level!==level.value||m.signature!==signature()){
      send('reject',{to:m.from});return;
     }
     peer=m.from;const seed=crypto.getRandomValues(new Uint32Array(1))[0],now=Date.now(),startAt=now+3500;
     send('ready',{to:peer,seed,startAt,hostAt:now});scheduleRound(seed,startAt);return;
    }
    if(m.type==='ready'&&!host&&!peer&&m.to===playerId&&Number.isInteger(m.seed)&&Number.isFinite(m.startAt)){
     // The host clock is the shared reference. Midpoint estimation compensates device clock skew.
     const now=Date.now(),skew=Number.isFinite(m.hostAt)?m.hostAt-(helloAt+now)/2:0;
     const localStart=m.startAt-skew;if(Math.abs(localStart-now)>15000)return;
     peer=m.from;scheduleRound(m.seed,m.startAt,localStart);return;
    }
    if(m.type==='reject'&&m.to===playerId&&!host&&!peer){roomFailure('اختر اللعبة والنطاق والمستوى نفسيهما لدى صديقك.');return;}
    if(m.from!==peer)return;
    if(m.type==='resume'){progress();if(ended)send('finish',{score});}
    if(m.type==='progress'&&Number.isFinite(m.score)&&Number.isFinite(m.correct)&&!peerFinished){
     lastPeerScore=Math.max(0,Math.round(m.score));showPeer('الصديق: '+lastPeerScore+' نقطة | '+Math.max(0,Math.round(m.correct))+' صحيحة'+(Number.isInteger(m.answered)?' من '+m.answered:''));
    }
    if(m.type==='finish'){
     peerFinished=true;if(Number.isFinite(m.score))lastPeerScore=Math.max(0,Math.round(m.score));
     showPeer('أنهى الصديق جولته • '+lastPeerScore+' نقطة');
    }
    if(m.type==='leave'){
     if(active){showPeer('غادر الصديق؛ تستمر الجولة فرديًا.');dropRoom();}
     else if(!ended)roomFailure('غادر الصديق الغرفة.');
    }
   }
   function connection(state){
    if(epoch!==roomEpoch)return;
    if(state==='SUBSCRIBED'){
     roomReady=true;clearTimeout(reconnectTimer);
     if(peer&&(active||ended)){send('resume');progress();if(ended)send('finish',{score});return;}
     if(roundStart)return;
     status.textContent=mode.value==='random'?'بانتظار اتصال المنافس…':host?'شارك الرمز مع صديقك: '+code:'بانتظار قبول المضيف…';$('[data-ac="copy"]').hidden=!host;
     if(!host){const hello=()=>{if(epoch!==roomEpoch||peer||!roomReady)return;helloAt=Date.now();send('hello',{kind,unit,lesson,level:level.value,signature:signature()});helloRetry=setTimeout(hello,1200);};hello();}
     clearTimeout(roomTimer);roomTimer=setTimeout(()=>{if(!peer)roomFailure('لم ينضم صديق خلال دقيقتين. أعد المحاولة.');},120000);
    }else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(state)){
     roomReady=false;
     if(peer&&(active||ended)){
      showPeer('انقطع الاتصال • جارٍ انتظار عودة الغرفة');clearTimeout(reconnectTimer);
      reconnectTimer=setTimeout(()=>{if(!roomReady){showPeer('انتهت مهلة الاتصال • نُكمل الجولة محليًا');dropRoom();}},30000);
     }else roomFailure('تعذر الاتصال بخدمة اللعب المباشر.');
    }
   }
   try{
    const opened=await Auth.arcadeChannel(code);if(epoch!==roomEpoch){await opened.remove(opened.channel);return;}
    room=opened;room.channel.on('broadcast',{event:'arcade'},receive).subscribe(connection);
   }catch(err){if(epoch===roomEpoch)roomFailure(err.message||'تعذر الاتصال.');}
  }
  mode.addEventListener('change',()=>{$('[data-code-label]').hidden=mode.value!=='join';status.textContent='';count();});
  const cues={
   start:[392,660,.22], correct:[554,830,.18], wrong:[196,115,.17],
   clear:[523,1046,.23], laser:[1046,174,.09], pop:[740,370,.1],
   wave:[330,660,.25], tap:[440,349,.05], finish:[440,880,.26], loss:[196,98,.3]
  };
  function beep(event,lane=0){
   const volume=Number(S.settings?.volume??.5);
   if(!soundEnabled||!volume)return;
   try{
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
    audio??=new AC();
    if(audio.state==='suspended')void audio.resume().catch(()=>{});
    const note=[262,330,392,523][lane];
    const [from,to,duration]=event==='tile'?[note,note,.18]:cues[event];
    const oscillator=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
    oscillator.type=['laser','loss','wrong'].includes(event)?'triangle':'sine';
    oscillator.frequency.setValueAtTime(from,now);
    oscillator.frequency.exponentialRampToValueAtTime(to,now+duration);
    gain.gain.setValueAtTime(volume*.065,now);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    oscillator.connect(gain);gain.connect(audio.destination);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
    oscillator.start();oscillator.stop(now+duration);
   }catch{}
  }
  function burst(x,y,c){if(S.settings?.lowEffects||particles.length>=180)return;for(let i=0;i<12;i++){const a=Math.random()*Math.PI*2;particles.push({x,y,vx:Math.cos(a)*70,vy:Math.sin(a)*70,t:.55,c});}}
  function paintRect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h);ctx.fillStyle='#ffffff35';ctx.fillRect(x+2,y+2,Math.max(0,w-4),3);}
  function disk(x,y,r,c){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();ctx.beginPath();ctx.arc(x-r*.25,y-r*.25,r*.26,0,Math.PI*2);ctx.fillStyle='#ffffff80';ctx.fill();}
  function initBlocks(){state={board:Array.from({length:20},()=>Array(10).fill(0)),bag:[],piece:null,x:0,y:0,fall:0,lines:0};spawn();}
  function spawn(){let s=state;if(!s.bag.length)s.bag=deterministic([0,1,2,3,4,5,6],random);const k=s.bag.pop();s.piece={m:shapes[k].map(r=>r.slice()),c:k+1};s.x=4-Math.floor(s.piece.m[0].length/2);s.y=0;if(blockCollision(s.x,s.y,s.piece.m))finish('امتلأت اللوحة');}
  function blockCollision(x,y,m){return m.some((r,j)=>r.some((v,i)=>v&&(x+i<0||x+i>=10||y+j>=20||(y+j>=0&&state.board[y+j][x+i]))));}
  function blockMove(dx,dy){const s=state;if(!blockCollision(s.x+dx,s.y+dy,s.piece.m)){s.x+=dx;s.y+=dy;return true;}if(dy>0)requestAction('drop');return false;}
  function lock(){const s=state;for(let j=0;j<s.piece.m.length;j++)for(let i=0;i<s.piece.m[j].length;i++)if(s.piece.m[j][i]){if(s.y+j<0){finish('امتلأت اللوحة');return;}s.board[s.y+j][s.x+i]=s.piece.c;}
   let cleared=0;s.board=s.board.filter((r,j)=>{if(r.every(Boolean)){cleared++;burst(160,20+j*20,'#fbbf24');return false;}return true;});while(s.board.length<20)s.board.unshift(Array(10).fill(0));if(cleared){s.lines+=cleared;score+=cleared*cleared*100;beep('clear');}spawn();}
  function rotate(){const s=state,m=s.piece.m[0].map((_,i)=>s.piece.m.map(r=>r[i]).reverse());for(const dx of [0,-1,1,-2,2])if(!blockCollision(s.x+dx,s.y,m)){s.x+=dx;s.piece.m=m;break;}}
  function initSpace(){state={x:160,shots:[],enemies:[],enemyShots:[],dir:1,wave:0,fire:0,enemyFire:0,shield:0,frozen:0,boost:0};wave();}
  function wave(){const s=state;s.wave++;if(s.wave>1)beep('wave');s.enemies=[];for(let y=0;y<3+Math.min(2,s.wave-1);y++)for(let x=0;x<7;x++)s.enemies.push({x:35+x*40,y:36+y*27,c:colors[y]});s.dir=1;}
  function fire(){const s=state;if(s.fire>0||s.frozen>0)return;s.shots.push({x:s.x,y:397});s.fire=s.boost>0?.13:.22;beep('laser');}
  function hit(){if(state.shield>0)return;health--;state.shield=1.5;burst(state.x,408,'#fb7185');if(health<=0)finish('انتهت فرص المركبة');}
  const R=18,cols=8,rows=11,dx=36,dy=31;
  function pos(r,c){return{x:24+c*dx+(r%2?18:0),y:25+r*dy};}
  function neighbors(r,c){const d=r%2?1:-1;return [[r,c-1],[r,c+1],[r-1,c],[r-1,c+d],[r+1,c],[r+1,c+d]].filter(([y,x])=>y>=0&&y<rows&&x>=0&&x<cols);}
  function bubbleColor(){const a=state.grid.flat().filter(v=>v>=0);return a.length?a[Math.floor(random()*a.length)]:Math.floor(random()*5);}
  function initBubble(){state={grid:Array.from({length:rows},(_,r)=>Array.from({length:cols},()=>r<4?Math.floor(random()*5):-1)),aim:-Math.PI/2,ball:null,color:0,shots:0};state.color=bubbleColor();}
  function bubbleFire(){const s=state;if(s.ball)return;s.ball={x:160,y:414,vx:Math.cos(s.aim)*365,vy:Math.sin(s.aim)*365,c:s.color};}
  function bubblePenalty(){const s=state;if(s.grid[rows-1].some(v=>v>=0)){finish('وصلت الفقاعات إلى الأسفل');return;}s.grid.pop();s.grid.unshift(Array.from({length:cols},()=>Math.floor(random()*5)));if(s.grid[rows-1].some(v=>v>=0))finish('وصلت الفقاعات إلى الأسفل');}
  function dropChosen(ok){const s=state;let shifted=false;if(!ok){const choices=Array.from({length:10-s.piece.m[0].length+1},(_,i)=>i).filter(x=>x!==s.x&&!blockCollision(x,s.y,s.piece.m)).sort((a,b)=>Math.abs(b-s.x)-Math.abs(a-s.x)||a-b);if(choices.length){s.x=choices[0];shifted=true;}else{if(s.board[0].some(Boolean)){finish('امتلأت اللوحة');return;}s.board.shift();const hole=Math.floor(random()*10);s.board.push(Array.from({length:10},(_,i)=>i===hole?0:7));if(blockCollision(s.x,s.y,s.piece.m)){finish('امتلأت اللوحة');return;}}}while(!blockCollision(s.x,s.y+1,s.piece.m)){s.y++;if(ok)score+=2;}s.lastPlacement={column:s.x,row:s.y,correct:ok};lock();return shifted;}
  function requestAction(action){if(!active||ended||paused||current||actionPending||action==='shoot'&&state.ball)return;actionPending=action;if(!showQuestion()){actionPending=null;finish('أكملت جميع أسئلة المستوى');}}
  function connected(seeds,color=null){const s=state,seen=new Set(),queue=seeds.slice();while(queue.length){const [r,c]=queue.pop(),k=r*cols+c,v=s.grid[r][c];if(seen.has(k)||v<0||(color!==null&&v!==color))continue;seen.add(k);queue.push(...neighbors(r,c));}return seen;}
  function bubbleSet(b){const s=state,candidates=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(s.grid[r][c]<0&&(r===0||neighbors(r,c).some(([y,x])=>s.grid[y][x]>=0))){const p=pos(r,c);candidates.push({r,c,d:Math.hypot(p.x-b.x,p.y-b.y)});}candidates.sort((a,b)=>a.d-b.d);if(!candidates.length){finish('امتلأت اللوحة');return;}const {r,c}=candidates[0];s.grid[r][c]=b.c;s.ball=null;const group=connected([[r,c]],b.c);const blast=s.blast;if(blast){s.blast=false;for(const [y,x] of neighbors(r,c))if(s.grid[y][x]>=0)group.add(y*cols+x);}if(blast||group.size>=3){for(const k of group){const p=pos(Math.floor(k/cols),k%cols);burst(p.x,p.y,colors[b.c]);s.grid[Math.floor(k/cols)][k%cols]=-1;}const keep=connected(Array.from({length:cols},(_,i)=>[0,i]));let fallen=0;for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(s.grid[y][x]>=0&&!keep.has(y*cols+x)){s.grid[y][x]=-1;fallen++;}score+=group.size*30+fallen*45;beep('pop');}else if(++s.shots%5===0){if(s.grid[rows-1].some(v=>v>=0)){finish('وصلت الفقاعات إلى الأسفل');return;}s.grid.pop();s.grid.unshift(Array.from({length:cols},()=>Math.floor(random()*5)));}if(s.grid[rows-1].some(v=>v>=0)){finish('وصلت الفقاعات إلى الأسفل');return;}if(s.grid.flat().every(v=>v<0)){score+=300;initBubble();}else s.color=bubbleColor();}
  function initTiles(){state={tiles:[],spawn:0,combo:0,best:0,lane:0};}
  function tap(lane){const s=state;if(lane<0||lane>3||kind!==3||!active||paused||current||ended)return;const t=s.tiles.filter(t=>t.lane===lane&&!t.hit&&t.y+34>=274&&t.y+34<=420).sort((a,b)=>b.y-a.y)[0];if(!t){if(s.guard){s.guard=false;return;}s.combo=0;health--;beep('wrong');if(health<=0)finish('انتهت فرص البلاطات');return;}t.hit=true;s.combo++;s.best=Math.max(s.best,s.combo);const precise=Math.abs(t.y+34-347)<=24;score+=(precise?100+s.combo*4:60+s.combo)*(s.doubleHits>0?2:1);if(s.doubleHits>0)s.doubleHits--;s.precise=precise;burst(lane*80+40,t.y+20,'#2dd4bf');beep('tile',lane);}
  function input(a){if(!active||paused||ended||current)return;
   if(kind===0){if(a==='left')blockMove(-1,0);if(a==='right')blockMove(1,0);if(a==='up')rotate();if(a==='down')requestAction('drop');}
   if(kind===1&&state.frozen<=0){if(a==='left')state.x=Math.max(16,state.x-20);if(a==='right')state.x=Math.min(304,state.x+20);if(a==='up'||a==='down')fire();}
   if(kind===2){if(a==='left')state.aim=Math.max(-Math.PI+.17,state.aim-.12);if(a==='right')state.aim=Math.min(-.17,state.aim+.12);if(a==='up'||a==='down')requestAction('shoot');}
   if(kind===3)tap(['left','up','down','right'].indexOf(a));}
  function update(dt){const s=state;elapsed+=dt;if(elapsed>=MAX_TIME){finish('انتهى وقت الجولة');return;}
   if(kind===0){s.fall+=dt;if(s.fall>=Math.max(.14,.8/speed-s.lines*.025)){s.fall=0;blockMove(0,1);}}
   if(kind===1){s.fire-=dt;s.shield-=dt;s.frozen=Math.max(0,s.frozen-dt);s.boost=Math.max(0,s.boost-dt);if(s.frozen<=0&&keys.has('ArrowLeft'))s.x=Math.max(16,s.x-dt*210);if(s.frozen<=0&&keys.has('ArrowRight'))s.x=Math.min(304,s.x+dt*210);if(keys.has(' '))fire();const step=(25+s.wave*8)*speed*s.dir*dt;for(const a of s.enemies)a.x+=step;if(s.enemies.some(a=>a.x<16||a.x>304)){s.dir*=-1;for(const a of s.enemies){a.x=Math.max(16,Math.min(304,a.x));a.y+=15;}}if(s.enemies.some(a=>a.y>370)){finish('وصل الغزاة إلى المركبة');return;}s.enemyFire-=dt;if(s.enemyFire<=0&&s.enemies.length){const a=s.enemies[Math.floor(random()*s.enemies.length)];s.enemyShots.push({x:a.x,y:a.y});s.enemyFire=1.3/speed;}for(const b of s.shots){b.y-=dt*440;const i=s.enemies.findIndex(a=>Math.abs(a.x-b.x)<16&&Math.abs(a.y-b.y)<12);if(i>=0){const a=s.enemies.splice(i,1)[0];burst(a.x,a.y,a.c);score+=50;b.y=-30;}}s.shots=s.shots.filter(b=>b.y>0);for(const b of s.enemyShots){b.y+=dt*165*speed;if(Math.abs(b.x-s.x)<17&&Math.abs(b.y-408)<16){b.y=H+1;hit();}}s.enemyShots=s.enemyShots.filter(b=>b.y<H);if(!s.enemies.length){score+=200;wave();}}
   if(kind===2&&s.ball){const b=s.ball;b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.x<R||b.x>W-R){b.x=Math.max(R,Math.min(W-R,b.x));b.vx*=-1;}let collision=b.y<25;for(let r=0;r<rows&&!collision;r++)for(let c=0;c<cols;c++)if(s.grid[r][c]>=0){const p=pos(r,c);if(Math.hypot(p.x-b.x,p.y-b.y)<R*1.8){collision=true;break;}}if(collision)bubbleSet(b);}
   if(kind===3){s.spawn-=dt;if(s.spawn<=0){s.tiles.push({lane:Math.floor(random()*4),y:-70,hit:false});s.spawn=Math.max(.29,.83/speed-elapsed*.0015);}for(const t of s.tiles){t.y+=dt*(140+elapsed*.6)*speed;if(!t.hit&&t.y>H){t.hit=true;if(s.guard){s.guard=false;continue;}s.combo=0;health--;if(health<=0){finish('انتهت فرص البلاطات');return;}}}s.tiles=s.tiles.filter(t=>t.y<H+100);}
   if(kind===1&&!ended&&elapsed>=nextQ&&(rankSession||qi<questions.length)){nextQ+=14;showQuestion();}
  }
  const field=ctx.createLinearGradient(0,0,W,H);
  const palettes=[['#092c33','#101b30'],['#231b43','#071729'],['#0c4555','#0c2334'],['#251947','#122336']];
  field.addColorStop(0,palettes[kind][0]);field.addColorStop(1,palettes[kind][1]);
  function ship(x,y,hostile,tint){
   ctx.save();ctx.translate(x,y);if(hostile)ctx.rotate(Math.PI);
   ctx.fillStyle=tint;ctx.beginPath();ctx.moveTo(0,-15);ctx.lineTo(6,-2);ctx.lineTo(15,5);
   ctx.lineTo(15,11);ctx.lineTo(4,7);ctx.lineTo(0,10);ctx.lineTo(-4,7);
   ctx.lineTo(-15,11);ctx.lineTo(-15,5);ctx.lineTo(-6,-2);ctx.closePath();ctx.fill();
   ctx.strokeStyle='#d0f0fa';ctx.lineWidth=1;ctx.stroke();ctx.fillStyle='#162b48';ctx.fillRect(-2,-6,4,12);
   ctx.fillStyle='#ffb156';ctx.fillRect(-2,10,4,3+Math.sin(elapsed*16)*2);ctx.restore();
  }
  function guideShot(s){
   const vx=Math.cos(s.aim),vy=Math.sin(s.aim),edge=vx<0?R:W-R;
   const impact=Math.abs(vx)<.001?Infinity:(edge-160)/vx;
   const range=Math.min(235,(25-414)/vy);
   ctx.beginPath();ctx.moveTo(160,414);
   if(impact>=range)ctx.lineTo(160+range*vx,414+range*vy);
   else{ctx.lineTo(edge,414+impact*vy);ctx.lineTo(edge-(range-impact)*vx,414+range*vy);}
   ctx.stroke();
  }
  function draw(){ctx.fillStyle=field;ctx.fillRect(0,0,W,H);if(!state)return;const s=state;
   if(kind===0){for(let y=0;y<20;y++)for(let x=0;x<10;x++){ctx.strokeStyle='#ffffff12';ctx.strokeRect(60+x*20,20+y*20,20,20);if(s.board[y][x])paintRect(61+x*20,21+y*20,18,18,colors[s.board[y][x]-1]);}if(s.piece){let target=s.y;while(!blockCollision(s.x,target+1,s.piece.m))target++;
    ctx.strokeStyle='#94f8cb99';ctx.setLineDash([3,3]);s.piece.m.forEach((row,y)=>row.forEach((v,x)=>{if(v)ctx.strokeRect(62+(s.x+x)*20,22+(target+y)*20,16,16);}));ctx.setLineDash([]);}
    if(s.piece)s.piece.m.forEach((row,y)=>row.forEach((v,x)=>{if(v)paintRect(61+(s.x+x)*20,21+(s.y+y)*20,18,18,colors[s.piece.c-1]);}));}
   if(kind===1){for(let i=0;i<65;i++){ctx.fillStyle=i%4?'#8da5c5':'#dbeafe';ctx.fillRect((i*71)%W,(i*137+elapsed*12)%H,1,1);}for(const a of s.enemies)ship(a.x,a.y,true,a.c);ship(s.x,407,false,'#38cac5');if(s.shield>0){ctx.strokeStyle='#aaf7ff';ctx.beginPath();ctx.arc(s.x,407,23,0,2*Math.PI);ctx.stroke();}for(const b of s.shots)paintRect(b.x-2,b.y,4,10,'#5eead4');for(const b of s.enemyShots)paintRect(b.x-2,b.y,4,8,'#fb7185');}
   if(kind===2){for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)if(s.grid[r][c]>=0){const p=pos(r,c);disk(p.x,p.y,R-1,colors[s.grid[r][c]]);}ctx.strokeStyle='#cbd5e1';ctx.setLineDash([5,8]);guideShot(s);ctx.setLineDash([]);disk(160,414,R,colors[s.color]);if(s.ball)disk(s.ball.x,s.ball.y,R,colors[s.ball.c]);}
   if(kind===3){for(let i=0;i<4;i++){ctx.fillStyle=i%2?'#805bd126':'#63cfff20';ctx.fillRect(i*80,0,79,H);}ctx.fillStyle='#2dd4bf55';ctx.fillRect(0,274,W,146);ctx.fillStyle='#cffdf8';ctx.fillRect(0,346,W,2);for(const t of s.tiles)if(!t.hit){paintRect(t.lane*80+3,t.y,74,67,['#217c81','#405eaa','#875a99','#926c3a'][t.lane]);ctx.strokeStyle='#60a5fa';ctx.strokeRect(t.lane*80+3,t.y,74,67);}}
   for(const p of particles){ctx.globalAlpha=Math.min(1,p.t*2);paintRect(p.x,p.y,3,3,p.c);}ctx.globalAlpha=1;
  }
  const extraStat=document.createElement('span');$('.arcade-stats').append(extraStat);
  function stats(){extraStat.textContent=kind===0?'الصفوف: '+state.lines:kind===1?'الموجة: '+state.wave+(state.frozen>0?' | تجميد '+Math.ceil(state.frozen)+'ث':state.shield>0?' | درع '+Math.ceil(state.shield)+'ث':''):kind===2?'الإطلاقات: '+state.shots:'السلسلة: '+state.combo; $('[data-score]').textContent='النقاط: '+score;$('[data-health]').textContent=(kind===0||kind===2?'صحيحة: '+correct:'الفرص: '+health);$('[data-time]').textContent='الوقت: '+Math.max(0,Math.ceil(roundEndLocal?(roundEndLocal-Date.now())/1000:MAX_TIME-elapsed))+'ث';}
  function frame(now){if(!active||ended)return;if(scopeToken!==storageScope()){close();return;}const dt=Math.min(.035,(now-last)/1000||0);last=now;if(roundSeed!==null&&roundStart&&Date.now()>=roundEndLocal){finish('انتهى وقت المواجهة');return;}if(current){if(questionClock)questionClock.textContent='وقت الإجابة: '+Math.max(0,Math.ceil((questionDeadline-now)/1000))+' ث';if(now>=questionDeadline)answer(null,null);}else if(!paused){update(dt);for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.t-=dt;}particles=particles.filter(p=>p.t>0);}draw();stats();if(room&&now-lastSend>1000){lastSend=now;progress();}if(active&&!ended)raf=requestAnimationFrame(frame);}
  function displayQuestion(){answered=false;keys.clear();qbox.hidden=false;qbox.replaceChildren();const remaining=rankSession?Math.min(20000,current.remainingMs??0):12000;questionDeadline=performance.now()+remaining;const h=document.createElement('h3');h.textContent=current.prompt;qbox.append(h);questionClock=document.createElement('p');questionClock.setAttribute('role','timer');questionClock.textContent='وقت الإجابة: '+Math.ceil(remaining/1000)+' ث';qbox.append(questionClock);const opts=shuffle(current.payload.options);opts.forEach((o,i)=>{const b=document.createElement('button');b.textContent='أبجد'[i]+'. '+o.text;b.onclick=()=>answer(o.id,b);qbox.append(b);});qbox.querySelector('button')?.focus();canvas.hidden=false;$('[data-help]').hidden=true;}
  function showQuestion(){
   if(current||ended)return false;
   if(!rankSession){if(qi>=questions.length)return false;current=questions[qi++];displayQuestion();return true;}
   const sid=rankSession;current={loading:true};answered=true;keys.clear();qbox.hidden=false;qbox.textContent='جارٍ جلب السؤال من الخادم…';questionDeadline=Infinity;questionClock=null;$('[data-help]').hidden=true;
   void rankRpc('question',{p_session:sid}).then(q=>{
    if(closed||ended||rankSession!==sid||scopeToken!==storageScope())return;
    if(!q){current=null;finish('أكملت الأسئلة المصنفة المتاحة.');return;}
    if(!q.token||!Array.isArray(q.options)||q.options.length!==4)throw Error('سؤال غير صالح.');
    current={token:q.token,prompt:q.prompt,remainingMs:Math.max(0,Number(q.remainingMs)||0),payload:{options:q.options.map((text,i)=>({id:String(i),text}))}};qi++;displayQuestion();
   }).catch(()=>{if(!closed&&!ended&&rankSession===sid)finish('تعذر جلب السؤال؛ تبقى الإجابات المؤكدة محفوظة.');});
   return true;
  }
  function answer(id,b){
   if(answered||!current||ended)return;
   if(!rankSession){applyAnswer(id,b);return;}
   const sid=rankSession,token=current.token;if(rankPending||!token)return;rankPending=true;answered=true;questionDeadline=Infinity;questionClock=null;qbox.querySelectorAll('button').forEach(x=>x.disabled=true);
   void rankRpc('answer',{p_session:sid,p_token:token,p_choice:id===null?null:Number(id)}).then(receipt=>{
    if(closed||ended||rankSession!==sid||scopeToken!==storageScope())return;
    if(typeof receipt?.correct!=='boolean')throw Error('إجابة غير مؤكدة.');
    if(typeof PlatformRanking!=='undefined')PlatformRanking.invalidate();
    rankPending=false;applyAnswer(id,b,receipt);
   }).catch(()=>{if(!closed&&!ended&&rankSession===sid)finish('تعذر تأكيد الإجابة؛ لا نحتسب نتيجة غير مؤكدة.');}).finally(()=>{rankPending=false;});
  }
  function applyAnswer(id,b,receipt){answered=true;const question=current,action=actionPending,ok=receipt?receipt.correct:id===question.answer.option_id;ok?correct++:wrong++;beep(ok?'correct':'wrong');if(ok){score+=150;}else score=Math.max(0,score-50);
   current=null;actionPending=null;questionClock=null;qbox.hidden=true;canvas.hidden=false;$('[data-help]').hidden=false;
   let effect='';
   if(kind===0&&action==='drop'){const moved=dropChosen(ok);effect=ok?'تم إسقاط القطعة في المكان المختار.':moved?'عقوبة: هبطت القطعة في عمود مختلف.':'عقوبة: لا يوجد عمود بديل؛ أضيف صف.';}
   if(kind===1){if(ok){health=Math.min(5,health+1);state.shield=Math.max(6,state.shield);state.boost=8;effect='حياة إضافية + درع 6 ثوانٍ + سلاح أسرع 8 ثوانٍ.';}else{health--;state.frozen=3;state.shield=0;state.boost=0;state.enemyFire=0;keys.clear();effect='خسرت فرصة وتجمّدت المركبة 3 ثوانٍ.';if(health<=0)finish('انتهت فرص المركبة');}}
   if(kind===2&&action==='shoot'){if(ok){bubbleFire();effect='انطلقت الفقاعة نحو هدفك.';}else{bubblePenalty();effect='لم تُطلق الفقاعة؛ نزل صف كامل.';}}
   if(kind===3){if(ok){health=Math.min(5,health+1);state.guard=true;state.doubleHits=3;}else{state.combo=0;health--;if(health<=0)finish('انتهت فرص البلاطات');}}
   $('[data-help]').textContent=(ok?'صحيح +150 نقطة. ':'خطأ −50 نقطة. الإجابة: '+(receipt?receipt.answer:question.payload.options.find(o=>o.id===question.answer.option_id)?.text)+'. ')+effect;
   last=performance.now();if(!ended){stats();canvas.focus();}progress();
  }
  function finish(reason){if(ended)return;const wasRanked=!!rankSession;closeRank();progress();send('finish',{score});ended=true;active=false;cancelAnimationFrame(raf);keys.clear();$('[data-play]').hidden=true;const out=$('[data-result]');out.hidden=false;out.innerHTML='<h3></h3><p></p><p data-peer-result></p><p>نقاط الحركة ونتيجة الصديق إرشادية وغير مصنفة. <span data-rank-status>'+(wasRanked?'الإجابات التي أكدها الخادم تدخل ترتيب المعرفة.':'هذه الجولة غير مصنفة في الترتيب العام حاليًا.')+'</span></p><button data-ac="again" class="arcade-primary">العب مجددًا</button>';if(peer){const rematch=document.createElement('button');rematch.dataset.ac='rematch';rematch.textContent='إعادة المواجهة مع صديقك';out.append(rematch);}out.querySelector('h3').textContent=reason;out.querySelector('p').textContent='النقاط: '+score+' | صحيحة: '+correct+' | خاطئة: '+wrong;if(peer)showPeer(peerFinished?'أنهى الصديق جولته • '+lastPeerScore+' نقطة':'الصديق • '+lastPeerScore+' نقطة');beep(elapsed>=MAX_TIME?'finish':'loss');}
  function count(){const n=bank.filter(q=>q.difficulty===level.value).length;$('[data-count]').textContent=mode.value==='ranked'?'يتحقق الخادم من توفر الأسئلة عند بدء الجولة.':n?'متاح '+n+' سؤال في هذا المستوى.':'لا تتوفر أسئلة موثقة لهذا المستوى.';$('[data-ac="start"]').disabled=mode.value==='ranked'?rankStarting:n===0;}
  function start(){lockSetup(true);$('[data-ac="pause"]').textContent='⏸';random=roundSeed===null?Math.random:seeded(roundSeed);questions=roundSeed===null?shuffle(selection()):deterministic(selection(),seeded(roundSeed^0x9e3779b9));beep('start');score=correct=wrong=elapsed=qi=0;health=3;nextQ=2.5;actionPending=null;questionClock=null;speed={easy:.8,medium:1,hard:1.3}[level.value];active=true;paused=ended=answered=false;current=null;particles=[];keys.clear();qbox.hidden=true;canvas.hidden=false;canvas.tabIndex=0;$('[data-help]').hidden=false;$('[data-setup]').hidden=true;$('[data-result]').hidden=true;$('[data-play]').hidden=false;$('[data-scope-label]').textContent=scopeSelect?'الدرس: '+scopeSelect.selectedOptions[0].textContent:'';const help=['حرّك ودوّر ثم اضغط السهم للأسفل لتأكيد المكان والإجابة.','الأسهم للحركة والمسافة لإطلاق النار.','حدد الاتجاه باللمس أو الأسهم، ثم أجب لإطلاق الفقاعة.','اضغط المسارات أو مفاتيح D F J K.'][kind];$('[data-help]').textContent=help;[initBlocks,initSpace,initBubble,initTiles][kind]();last=performance.now();canvas.focus();raf=requestAnimationFrame(frame);}
  function close(){closed=true;closeRank();dropRoom();active=false;cancelAnimationFrame(raf);keys.clear();document.removeEventListener('keydown',keydown);document.removeEventListener('keyup',keyup);document.removeEventListener('visibilitychange',visibility);audio?.close().catch(()=>{});d.remove();closeActive=null;}
  const soundButton=$('[data-ac="sound"]');
  soundButton.setAttribute('aria-pressed',String(soundEnabled));soundButton.textContent=soundEnabled?'الصوت: يعمل':'الصوت: مغلق';
  function keydown(ev){if(!active||current||ended||ev.target instanceof HTMLSelectElement)return;const map={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',' ':'up'};if(kind===3&&['d','f','j','k'].includes(ev.key.toLowerCase())){ev.preventDefault();if(!ev.repeat)tap(['d','f','j','k'].indexOf(ev.key.toLowerCase()));return;}if(map[ev.key]){ev.preventDefault();keys.add(ev.key);if(!ev.repeat||kind===0||kind===2)input(map[ev.key]);}}
  function keyup(ev){keys.delete(ev.key);}
  function visibility(){if(document.hidden&&active&&!current){paused=true;keys.clear();$('[data-ac="pause"]').textContent='استئناف';}}
  d.addEventListener('click',ev=>{const b=ev.target.closest('[data-ac]');if(!b)return;const a=b.dataset.ac;if(a==='close')close();else if(a==='finish'&&active){finish('أنهيت الجولة');}else if(a==='sound'){soundEnabled=!soundEnabled;b.setAttribute('aria-pressed',String(soundEnabled));b.textContent=soundEnabled?'الصوت: يعمل':'الصوت: مغلق';if(soundEnabled)beep('tap');}else if(a==='copy'){(navigator.share?navigator.share({text:games[kind].name+' · '+roomCode}):navigator.clipboard.writeText(roomCode)).then(()=>{status.textContent='تم نسخ رمز الغرفة.';}).catch(()=>{status.textContent='انسخ الرمز يدويًا: '+roomCode;});}else if(a==='start'){if(mode.value==='solo')start();else if(mode.value==='ranked')void startRank();else void connectRoom();}else if(a==='rematch'&&ended&&room){const code=roomCode;ended=false;dropRoom();mode.value=wasHost?'host':'join';$('[data-result]').hidden=true;$('[data-setup]').hidden=false;void connectRoom(code);}else if(a==='again'){ended=false;dropRoom();lockSetup(false);$('[data-ac="copy"]').hidden=true;status.textContent='';$('[data-result]').hidden=true;$('[data-setup]').hidden=false;count();}else if(a==='pause'&&!current){paused=!paused;keys.clear();b.textContent=paused?'استئناف':'⏸';last=performance.now();}else input(a);});
  canvas.addEventListener('pointerdown',ev=>{if(!active||paused||current||ended)return;const r=canvas.getBoundingClientRect(),x=(ev.clientX-r.left)*W/r.width,y=(ev.clientY-r.top)*H/r.height;if(kind===3)tap(Math.min(3,Math.floor(x/80)));if(kind===2){state.aim=Math.max(-Math.PI+.17,Math.min(-.17,Math.atan2(y-414,x-160)));requestAction('shoot');}if(kind===1&&state.frozen<=0){state.x=Math.max(16,Math.min(304,x));fire();}if(kind===0){const col=Math.round((x-60)/20-state.piece.m[0].length/2);const target=Math.max(0,Math.min(10-state.piece.m[0].length,col));if(!blockCollision(target,state.y,state.piece.m))state.x=target;}});
  d.addEventListener('cancel',ev=>{ev.preventDefault();close();});level.addEventListener('change',count);document.addEventListener('keydown',keydown);document.addEventListener('keyup',keyup);document.addEventListener('visibilitychange',visibility);mode.value=initialMode;closeActive=close;count();d.showModal();
 }
 document.addEventListener('click',ev=>{const b=ev.target.closest?.('[data-arcade],[data-arcade-online]');if(b&&!b.disabled)launch(Number(b.dataset.arcade??b.dataset.arcadeOnline),b.dataset.unit,b.dataset.lesson,b.dataset.arcadeOnline!==undefined?'host':'solo');});
 return {cards,eligible};
})();
