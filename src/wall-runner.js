const WallRunner=(()=>{
 let race=null;
 function reset(){race=null;}
 function stage(r){
  const id=r.id||r.questions;
  if(!race||race.id!==id)race={id,lane:1,position:1,dodged:0,hits:0,index:-1,passed:0,flash:0};
  if(race.index!==r.index){
   race.index=r.index;race.start=r.elapsed;race.passed=0;race.gate=false;
  }
  return race;
 }
 function markup(r){
  const s=stage(r);
  return `<div class="runner-track"><canvas data-runner tabindex="0" width="640" height="300" aria-label="سباق بثلاثة مسارات. استخدم سهمي اليمين واليسار أو المس المسار"></canvas><div class="runner-input" dir="ltr"><button type="button" data-steer="-1" aria-label="انتقل يسارًا">◀</button><output data-run-status aria-live="polite">عوائق تجاوزتها: ${nf(s.dodged)}</output><button type="button" data-steer="1" aria-label="انتقل يمينًا">▶</button></div></div>`;
 }
 function bind(r){
  const c=document.querySelector('[data-runner]');if(!c)return ()=>{};
  const ctx=c.getContext('2d'),s=stage(r),box=c.parentElement,status=box.querySelector('output');
  const move=lane=>{if(r.phase==='playing'&&!s.gate)s.lane=Math.max(0,Math.min(2,lane));};
  box.querySelectorAll('[data-steer]').forEach(b=>b.onclick=()=>move(s.lane+Number(b.dataset.steer)));
  c.onkeydown=ev=>{if(['ArrowLeft','ArrowRight','a','d'].includes(ev.key)){ev.preventDefault();move(s.lane+(['ArrowLeft','a'].includes(ev.key)?-1:1));}};
  c.onpointerdown=ev=>{c.focus({preventScroll:true});const rect=c.getBoundingClientRect();move(Math.floor(3*(ev.clientX-rect.left)/rect.width));};
  if(document.activeElement===document.body)c.focus({preventScroll:true});
  const speed=({easy:.50,medium:.62,hard:.76}[r.level]||.58)+Math.min(.22,r.index*.02);
  const seed=Array.from(String(r.question?.id||r.questions?.[r.index]?.id||r.index)).reduce((sum,ch)=>sum+ch.charCodeAt(0),0);
  const lane=n=>(seed+n*2+r.index)%3;
  const coord=(l,z)=>({x:320+(l-1)*(39+z*151),y:68+204*z*z});
  const sky=ctx.createLinearGradient(0,0,0,300);sky.addColorStop(0,'#152a4e');sky.addColorStop(.6,'#57817d');sky.addColorStop(1,'#20343c');
  return (p,clock)=>{
   const t=Math.max(0,p.elapsed-s.start),travel=t*speed;
   const arrived=Math.floor(travel+.12);
   while(!s.gate&&s.passed<arrived){
    const hit=lane(s.passed)===Math.round(s.position);s.passed++;s.flash=t+.35;
    if(hit){s.hits++;playSound('wrong');}else{s.dodged++;playSound('point');}
    status.textContent=(hit?'اصطدمت بالحاجز':'تجاوزت الحاجز')+' · '+nf(s.dodged);
    if(r.questions){r.height=Math.max(.03,Math.min(.99,r.height+(hit?.055:-.038)));}
    if(!hit||s.passed>=2){s.gate=true;document.querySelector('.wall-question')?.removeAttribute('hidden');}
   }
   const step=Math.max(0,Math.min(.1,t-(s.lastTime??t)));s.lastTime=t;
   s.position+=(s.lane-s.position)*Math.min(1,step*14);
   ctx.fillStyle=sky;ctx.fillRect(0,0,640,300);
   ctx.fillStyle='#efce85';ctx.beginPath();ctx.arc(482,32,16,0,Math.PI*2);ctx.fill();
   for(let i=0;i<12;i++){const x=i*62;ctx.fillStyle=i%2?'#244449':'#1d3641';ctx.fillRect(x,55-(i%3)*9,49,43);ctx.beginPath();ctx.arc(x+24,55-(i%3)*9,18,Math.PI,0);ctx.fill();}
   ctx.fillStyle='#283a40';ctx.beginPath();ctx.moveTo(251,67);ctx.lineTo(389,67);ctx.lineTo(640,300);ctx.lineTo(0,300);ctx.fill();
   ctx.strokeStyle='#d4c18a';ctx.lineWidth=2;
   for(const l of [-.5,.5,1.5,2.5]){const a=coord(l,0),b=coord(l,1.12);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
   const z=travel%1,o=coord(lane(Math.floor(travel)),z),w=18+z*78;
   ctx.fillStyle='#a95337';ctx.fillRect(o.x-w/2,o.y-w*.55,w,w*.55);ctx.fillStyle='#f2bd71';ctx.fillRect(o.x-w/2,o.y-w*.55,w,4+z*3);
   const x=coord(s.position,.88).x,y=coord(1,.88).y,k=Math.sin(clock*11)*6;
   ctx.strokeStyle=t<s.flash?'#fff2a3':'#82e7d2';ctx.lineWidth=9;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y-27);ctx.lineTo(x,y-10);ctx.lineTo(x-8-k,y+4);ctx.moveTo(x,y-10);ctx.lineTo(x+8+k,y+5);ctx.moveTo(x-11,y-14+k);ctx.lineTo(x,y-25);ctx.lineTo(x+13,y-18-k);ctx.stroke();ctx.fillStyle='#f8ce9a';ctx.beginPath();ctx.arc(x,y-36,8,0,Math.PI*2);ctx.fill();
   const top=301-p.height*65;ctx.fillStyle='#704842';ctx.fillRect(0,top,640,80);ctx.strokeStyle='#c38a6c';ctx.lineWidth=2;for(let i=0;i<10;i++)ctx.strokeRect(i*74-15,top,74,19);
  };
 }
 return {reset,stage,markup,bind};
})();
