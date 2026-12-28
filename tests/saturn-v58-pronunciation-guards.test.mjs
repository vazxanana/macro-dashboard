import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';

async function question(p){
 await p.ask('compare the last two retests and trace both reversals');
 await p.ask('try the other side');
 assert.ok(tasks.traceChoiceToken(p.env));
}
async function call(t,saved=false){
 const p=historyPage(),access=[];
 p.bars[195].close=p.bars[188].close=9;
 await question(p);
 const mic=await talk35(false,{frameSize:320,speechChart:()=>p.state,
  traceChoice:()=>tasks.traceChoiceToken(p.env),receipt:q=>p.ask(q),
  zoneSounds:(mode,market)=>{
   access.push([mode,market]);
   return mode==='list'&&saved&&market==='xau'?[{sound:'sup ply',side:'supply'}]:[];
  }});
 t.after(()=>mic.live.dispose());
 return {mic,p,access};
}
for(const [event,change] of [
 ['expiry',p=>p.setNow(31000)],
 ['changed candle',p=>p.bars[185].low--],
 ['revised historical candle',p=>p.bars[81].low--],
 ['market switch',p=>p.state.market='nas100'],
 ['chart switch',p=>p.state.activeChart++],
 ['replacement question',question],
 ['revised window',p=>p.ask('make it six candles')],
 ['dismissal',p=>p.ask('never mind')]
]){
 test('pronunciation correction cannot apply or learn after '+event,async t=>{
  const {p,mic,access}=await call(t);
  const initial=tasks.traceChoiceToken(p.env);
  assert.match(await mic.voice('sup ply'),/supply or demand/i);
  assert.deepEqual(mic.asked,[]);
  await change(p);
  assert.notEqual(tasks.traceChoiceToken(p.env),initial);
  await mic.voice('remember supply');
  assert.deepEqual(mic.asked,[]);
  assert.equal(p.layers.length,0);
  assert.match(await mic.voice('review zone pronunciations'),/no saved zone pronunciations/i);
  assert.ok(access.every(([mode])=>mode==='list'));
 });
}
test('device pronunciation serves only its saved market and still requires drawing approval',async t=>{
 const {p,mic,access}=await call(t,true);
 assert.match(await mic.voice('sup ply'),/checking supply/i);
 assert.deepEqual(mic.asked,['supply']);
 assert.equal(p.layers.length,0);
 assert.ok(access.some(([mode,market])=>mode==='list'&&market==='xau'));
 p.state.market='nas100';
 await question(p);
 assert.match(await mic.voice('sup ply'),/supply or demand/i);
 assert.ok(access.some(([mode,market])=>mode==='list'&&market==='nas100'));
 assert.deepEqual(mic.asked,['supply']);
 assert.equal(p.layers.length,0);
 assert.ok(access.every(([mode])=>mode==='list'));
});
