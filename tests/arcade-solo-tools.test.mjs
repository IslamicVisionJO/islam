import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame as blocks} from '../public/arcade/blocks.mjs';
import {createGame as bubbles} from '../public/arcade/bubbles.mjs';
import {createGame as space} from '../public/arcade/space.mjs';
import {createGame as tiles} from '../public/arcade/tiles.mjs';

test('solo reverse rotation undoes clockwise rotation and competitive controls remain fixed',()=>{
 const solo=blocks({soloTools:true,rng:()=>.999}),original=solo.getState().active;
 solo.input('rotate',true);assert.notEqual(solo.getState().active.rotation,original.rotation);
 solo.input('reverse',true);assert.deepEqual(solo.getState().active,original);
 assert.equal(blocks().controls.some(control=>control.action==='reverse'),false);
});

test('a pearl can be exchanged once per shot and the swap resets after landing',()=>{
 const events=[],game=bubbles({soloTools:true,rng:()=>0,sound:cue=>events.push(cue)});
 const swaps=()=>events.filter(cue=>cue==='hold').length;
 game.input('swap',true);game.input('swap',true);assert.equal(swaps(),1);
 game.input('shoot',true);game.input('swap',true);assert.equal(swaps(),1);
 game.step(1);game.input('swap',true);assert.equal(swaps(),2);assert.ok(game.missionProgress>0);
 assert.equal(bubbles().controls.some(control=>control.action==='swap'),false);
});

test('defensive pulse removes enemy fire, consumes charge and cannot be repeated immediately',()=>{
 const game=space({soloTools:true,rng:()=>.3});
 for(let i=0;i<120&&!game.state.bolts.some(b=>b.owner<0);i++)game.step(1/60);
 assert.ok(game.state.bolts.some(b=>b.owner<0));game.input('pulse',true);
 assert.equal(game.state.bolts.some(b=>b.owner<0),false);assert.equal(game.pulses,0);
 const guard=game.state.pilots[0].guard;game.step(.1);game.input('pulse',true);
 assert.ok(game.state.pilots[0].guard<guard);
 assert.equal(space().controls.some(control=>control.action==='pulse'),false);
});

test('precision shield requires four consecutive perfect hits in solo',()=>{
 for(const soloTools of [false,true]){
  const game=tiles({soloTools,level:'easy',rng:()=>0});
  game.step(1.85);
  for(let i=0;i<4;i++){
   if(i)game.step(.72);
   game.input('lane'+i%2,true);game.input('lane'+i%2,false);
  }
  assert.equal(game.missionProgress,4);assert.equal(game.stats.shield,soloTools);
  game.step(1.1);assert.equal(game.stats.shield,false);assert.equal(game.stats.lives,soloTools?5:4);
 }
});
