// Short original cues. Each event has its own pitch contour and envelope.
const cues = {
  click:[400,310,.045], start:[330,525,.22], end:[290,132,.42], win:[440,880,.48],
  wrong:[216,117,.21], correct:[494,740,.21], reward:[587,1046,.26], power:[370,988,.24],
  pulse:[96,460,.31], clear:[523,1046,.22], drop:[247,123,.09], lock:[140,77,.08],
  hold:[330,440,.08], rotate:[440,556,.06], shoot:[1120,260,.10], explode:[125,34,.20],
  boss:[163,82,.4], level:[523,784,.31], miss:[185,98,.12], pop:[660,1050,.09],
  hit:[161,62,.13], checkpoint:[494,659,.19]
};
const keyPitches=[261.63,329.63,392,523.25];

export function makeAudio(muted,game){
 let ctx,volume=.25,notes=!muted,effects=!muted;
 function voice(type,start,end,length,gain,delay=0){
   const now=ctx.currentTime+delay,osc=ctx.createOscillator(),env=ctx.createGain();
   osc.type=type;
   osc.frequency.setValueAtTime(start,now);
   osc.frequency.exponentialRampToValueAtTime(end,now+length);
   env.gain.setValueAtTime(.0001,now);
   env.gain.exponentialRampToValueAtTime(Math.max(.0001,volume*gain),now+.008);
   env.gain.exponentialRampToValueAtTime(.0001,now+length);
   osc.connect(env);env.connect(ctx.destination);
   osc.start(now);osc.stop(now+length+.015);osc.onended=()=>{osc.disconnect();env.disconnect();};
 }
 return {
   set(v,n,e){volume=Math.max(0,Math.min(1,v));notes=n;effects=e;},
   unlock(){try{ctx??=new (window.AudioContext||window.webkitAudioContext)();void ctx.resume().catch(()=>{});}catch{}},
   play(name){
     const key=/^tile([0-3])$/.exec(name);
     if(!ctx||ctx.state!=='running'||!volume||(key?!notes:!effects))return;
     if(key){
       const pitch=keyPitches[Number(key[1])];
       voice('sine',pitch,pitch,.28,.24);
       voice('sine',pitch*2,pitch*2,.13,.06);return;
     }
     const cue=cues[name];if(!cue)return;
     const [start,end,length]=cue;
     voice(game==='bubbles'?'sine':'triangle',start,end,length,.17);
     if(['win','level','reward','start'].includes(name))voice('sine',end,end,length*.8,.12,length*.55);
   },
   close(){if(ctx)void ctx.close().catch(()=>{});}
 };
}
