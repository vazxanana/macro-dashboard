import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';

const request='compare the last two sup ply retests and trace both reversals';
const length='actually make it six candles',mode='trace the faster return instead';
for(const [name,edits,answer,both] of [
 ['side, window and ranking in one answer',[],'demand, make it six candles and trace the faster return',false],
 ['window and ranking before choosing a side',[length,mode],'demand',false],
 ['undo the ranking change while retaining the window',[length,mode,'undo that change'],'demand',true]
]){
 test('spoken comparison edits — '+name,async t=>{
  const p=historyPage(),answers=[];
  p.bars[195].close=p.bars[188].close=9;
  const original=structuredClone(p.bars);
  const mic=await talk35(false,{frameSize:320,speechChart:()=>p.state,
   traceChoice:()=>tasks.traceChoiceToken(p.env),receipt:async q=>{
    const result=await p.ask(q);
    answers.push(result);
    return result;
   }});
  t.after(()=>mic.live.dispose());
  assert.match(await mic.voice(request),/supply or demand/i);
  for(const edit of edits){
   await mic.voice(edit);
   assert.equal(mic.asked.length,0,edit);
   assert.equal(p.layers.length,0);
  }
  await mic.voice(answer);
  assert.equal(answers.length,1);
  const [preview]=answers;
  assert.ok(preview.ok,preview.text);
  assert.match(preview.text,/Preview.*Within 6 completed candles.*approve drawing/i);
  assert.deepEqual(Array.from(preview.text.matchAll(/Historical (supply|demand)/g),m=>m[1]),['demand','demand']);
  if(both)assert.match(preview.text,/Trace both reversals/i);
  else assert.match(preview.text,/Marker 2 returned first, on candle 3.*Trace marker 2/i);
  assert.equal(p.layers.length,0);
  await mic.voice('approve drawing');
  assert.equal(p.layers.length,1);
  p.paint();
  const labels=p.ops.filter(x=>x[0]==='fillText'&&x[1].startsWith('#')).map(x=>x[1]);
  assert.deepEqual(labels,both?['#1 high 15','#1 return 10','#2 high 11','#2 return 9']:['#2 high 11','#2 return 9']);
  assert.deepEqual(p.bars,original);
 });
}
