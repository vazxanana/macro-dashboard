import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';

for(const [sound,answer,side,mode,labels,learn] of [
 ['the man','remember demand','demand','both reversals',['#1 high 15','#2 high 11'],true],
 ['sup ply','supply','supply','the faster return',['#2 low 9'],false]
]){
 test('repair a complete spoken reversal comparison with '+answer,async t=>{
  const p=historyPage(),results=[];
  p.bars[195].close=p.bars[188].close=9;
  const original=structuredClone(p.bars);
  const mic=await talk35(false,{frameSize:320,speechChart:()=>p.state,
   traceChoice:()=>tasks.traceChoiceToken(p.env),receipt:async q=>{
    const result=await p.ask(q);
    results.push(result);
    return result;
   }});
  t.after(()=>mic.live.dispose());
  const request='compare the last two '+sound+' retests over five candles and trace '+mode;
  const corrected=request.replace(sound,side);
  const clarify=async()=>{
   const before=mic.asked.slice();
   assert.match(await mic.voice(request),/supply or demand/i);
   assert.deepEqual(mic.asked,before);
   assert.equal(p.layers.length,0);
  };
  const preview=async phrase=>{
   const before=mic.asked.slice();
   assert.match(await mic.voice(phrase),/preview/i);
   assert.deepEqual(mic.asked,[...before,corrected]);
   const result=results.at(-1);
   assert.equal(result.ok,true,result.text);
   assert.match(result.text,/Within 5 completed candles.*approve drawing/i);
   assert.deepEqual(Array.from(result.text.matchAll(/Historical (supply|demand)/g),m=>m[1]),[side,side]);
   assert.equal(p.layers.length,0);
  };
  await clarify();
  await preview(answer);
  await mic.voice('approve drawing');
  assert.equal(p.layers.length,1);
  p.paint();
  assert.deepEqual(p.ops.filter(x=>x[0]==='fillText'&&/^#\d (high|low)/.test(x[1])).map(x=>x[1]),labels);
  await mic.voice('undo Saturn drawing');
  assert.equal(p.layers.length,0);
  if(learn)await preview(request);
  else await clarify();
  assert.deepEqual(p.bars,original);
 });
}
