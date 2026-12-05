/** Central generated audio; no network assets or correctness cues during exams. */
const Sound=(()=>{
 let context,voice;
 const cues={
  start:[580,730,870],win:[920,1150,1380],defeat:[140,110,82],
  correct:[760,950],wrong:[170,125],level:[1200,1500,1800],achievement:[1040,1300,1560],
  coins:[980,1470],combo:[1100,1466],point:[760,960],finish:[660,825,990],
  timeout:[170,100],tap:[430,370],tick:[390,320],tie:[580,580],
  connect:[620,930],inspect:[340,510],unlock:[880,1320],build:[740,1110],
  spin:[260,80],stop:[680,340],suspense:[220,208],
  studioAid:[600,780,940],wallPush:[280,420,560],wallImpact:[150,85,55],wallStart:[360,490,700]
 };
 function stop(){try{voice?.stop();}catch{}voice=null;}
 function play(kind='tap'){
  if(!S.settings.sounds||document.querySelector('video:not([data-paused])')||S.session?.mode==='exam'&&S.session.phase!=='finished')return;
  try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;context??=new C();if(context.state==='suspended')void context.resume();stop();
   const key=typeof kind==='boolean'?(kind?'correct':'wrong'):kind;
   const notes=cues[key]||cues.tap,now=context.currentTime;
   const volume=Math.min(1,Math.max(0,Number(S.settings.volume??.5)));
   if(!volume)return;
   const duration=key==='spin'?.6:notes.length===3?.34:key==='suspense'?.3:.13;
   const o=context.createOscillator(),gain=context.createGain();
   o.type=['wrong','timeout','defeat','build','wallImpact'].includes(key)?'triangle':'sine';
   o.frequency.setValueAtTime(notes[0],now);
   for(let i=1;i<notes.length;i++)o.frequency.exponentialRampToValueAtTime(notes[i],now+duration*.85*i/(notes.length-1));
   gain.gain.setValueAtTime(volume*.065,now);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
   o.connect(gain).connect(context.destination);
   o.onended=()=>{o.disconnect();gain.disconnect();if(voice===o)voice=null;};
   o.start();o.stop(now+duration);voice=o;
  }catch{}
 }
 return {play,stop,status:()=>context?.state||'uninitialized'};
})();
