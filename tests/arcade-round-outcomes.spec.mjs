// Drive the actual guest route through 45-second rounds. A manual RAF clock
// lets the browser execute every simulation step without 6 minutes of waiting.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.ARCADE_TEST_URL||'http://127.0.0.1:4173/islam/';
const browser=await chromium.launch({executablePath:process.env.ARCADE_TEST_URL?process.env.CHROMIUM_PATH:'/usr/bin/chromium',args:['--no-sandbox']});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base);await page.locator('[data-action=guest-name]').click();
 await page.waitForFunction(()=>S.ready&&authState().mode==='guest');
 await page.evaluate(()=>go('educational'));
 const bank=await page.evaluate(async()=>await (await fetch('arcade/bank.json')).json());
 for(const game of ['blocks','space','bubbles','tiles']){
  await page.locator('[data-arcade-game='+game+']').click();
  const dialog=page.locator('dialog.arcade-modal');
  for(const winning of [true,false]){
   await dialog.locator('[name=duration]').selectOption('45');
   const result=await dialog.evaluate(async(el,{game,winning,bank})=>{
    const panel=el.querySelector('div').shadowRoot.querySelector('main');
    let canvas,ctx;
    const nowDescriptor=Object.getOwnPropertyDescriptor(performance,'now');
    const realRAF=window.requestAnimationFrame,realCancel=window.cancelAnimationFrame;
    let now=performance.now(),next=0;const frames=new Map();
    Object.defineProperty(performance,'now',{configurable:true,value:()=>now});
    window.requestAnimationFrame=fn=>{frames.set(++next,fn);return next;};
    window.cancelAnimationFrame=id=>frames.delete(id);
    const stats={answers:[],scored:0,paused:false};
    const key=(code,down)=>canvas.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,composed:true,cancelable:true}));
    const tap=code=>{key(code,true);key(code,false);};
    const pressText=text=>[...panel.querySelectorAll('button')].find(b=>b.textContent===text).click();
    const advance=()=>{now+=1000/60;const pending=[...frames.values()];frames.clear();for(const fn of pending)fn(now);};
    let playing=0,prev=[false,false,false,false];
    try{
     const randomBytes=crypto.getRandomValues.bind(crypto);
     crypto.getRandomValues=array=>array instanceof Uint32Array&&array.length===1?(array[0]=1,array):randomBytes(array);
     panel.querySelector('[type=submit]').click();
     for(let i=0;i<100&&!panel.querySelector('canvas');i++)await new Promise(resolve=>setTimeout(resolve,20));
     delete crypto.getRandomValues;canvas=panel.querySelector('canvas');ctx=canvas.getContext('2d');
     if(!panel.querySelector('.veil').hidden)throw Error('Gameplay did not start immediately');
     for(let step=0;step<3300&&!panel.querySelector('.debrief');step++){
      const answers=[...panel.querySelectorAll('.veil:not([hidden]) .answers button')];
      if(answers.length){
       const prompt=panel.querySelector('.veil p').textContent,q=bank.questions.find(row=>row.prompt===prompt&&row.level==='easy');
       if(!q)throw Error('Missing question: '+prompt);
       const correct=answers.findIndex(b=>b.textContent.slice(4)===q.options[q.correct]);
       if(correct<0)throw Error('Missing option: '+q.options[q.correct]);
       answers[winning?correct:(correct+1)%answers.length].click();
       stats.answers.push(winning);prev.fill(false);
      }
      if(!panel.querySelector('.veil')?.hidden)throw Error('Unrecognized round screen');
      if(playing===5){
       panel.querySelector('[data-action=pause]').click();
       const points=panel.querySelector('[data-score]').textContent;
       for(let i=0;i<9;i++)advance();
       if(panel.querySelector('[data-score]').textContent!==points)throw Error('Paused score changed');
       pressText('استئناف');stats.paused=true;
      }
      if(winning){
       if(game==='blocks'&&playing===1){tap('KeyZ');tap('Space');}
       if(game==='bubbles'&&playing===1){tap('KeyC');tap('Space');}
       if(game==='space'){
        key('Space',true);
        const right=(Math.floor((playing+28)/72)%2)===0;
        key(right?'ArrowLeft':'ArrowRight',false);key(right?'ArrowRight':'ArrowLeft',true);
        if(playing===450)tap('KeyE');
       }
       if(game==='tiles'){
        const colors=[[116,243,212],[155,174,255],[255,179,215],[255,225,135]];
        for(const [i,code] of ['KeyD','KeyF','KeyJ','KeyK'].entries()){
         const data=ctx.getImageData(Math.floor(canvas.width*(i+.25)/4),Math.floor(canvas.height*.83)-5,1,1).data;
         const active=colors[i].every((v,n)=>Math.abs(v-data[n])<=2);
         if(active&&!prev[i]){key(code,false);key(code,true);}
         prev[i]=active;
        }
       }
      }else if(game==='blocks'&&playing%3===1)tap('Space');
      advance();playing++;
      stats.scored=Math.max(stats.scored,Number(panel.querySelector('[data-score]')?.textContent)||0);
     }
     if(!panel.querySelector('.debrief'))throw Error('Round did not end');
     return {...stats,heading:panel.querySelector('.debrief h1').textContent};
    }finally{
     window.requestAnimationFrame=realRAF;window.cancelAnimationFrame=realCancel;
     if(nowDescriptor)Object.defineProperty(performance,'now',nowDescriptor);else delete performance.now;
    }
   },{game,winning,bank});
   await dialog.getByText('حُفظت نتيجة الجولة.').waitFor();
   assert.equal(result.heading,winning?'فزت بالجولة':'انتهت الجولة',JSON.stringify({game,winning,result}));
   assert.ok(result.paused);if(winning)assert.ok(result.answers.length&&result.scored>0);
   assert.equal(await page.evaluate(()=>S.profile.arcade.history[0].win),winning);
   await dialog.getByRole('button',{name:winning?'إعادة اللعب':'العودة إلى الألعاب',exact:true}).click();
   console.log('PASS',game,winning?'win and replay':'loss and exit',result.scored,result.answers.length);
  }
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
