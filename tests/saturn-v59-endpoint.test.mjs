import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';

async function start(t,mode){
 const p=historyPage();
 p.bars[195].close=p.bars[188].close=9;
 const mic=await talk35(false,{frameSize:320,speechChart:()=>p.state,
  traceChoice:()=>tasks.traceChoiceToken(p.env),receipt:q=>p.ask(q)});
 t.after(()=>mic.live.dispose());
 if(mode)await mic.voice(mode);
 assert.deepEqual(mic.asked,[]);
 await p.ask('compare the last two retests and trace both reversals');
 await p.ask('try the other side');
 assert.ok(tasks.traceChoiceToken(p.env));
 mic.scheduled.get(260)?.();
 for(let i=0;i<30;i++)mic.feed(.001,33);
 for(const x of [540,810,1090,970,720,810,690,520])mic.feed(x/32768,x);
 return {p,mic,prior:mode?1:0};
}
async function preview({p,mic,prior}){
 assert.equal(mic.requests.length,prior+1);
 mic.requests.at(-1).finish('Demand.');await mic.flush();
 assert.deepEqual(mic.asked,['demand']);
 assert.match(mic.spoken.join(' '),/checking demand/i);
 assert.equal(p.layers.length,0);
 for(let i=0;i<55;i++)mic.feed(.001,33);
 assert.equal(mic.requests.length,prior+1);
}
for(const [mode,ms] of [[null,300],['adapt to my pauses',460],['give me longer pauses',1000],['use quick pauses',300]]){
 test('160 ms chart reply waits exactly '+ms+' ms under '+(mode||'default timing'),async t=>{
  const session=await start(t,mode);
  const {mic,prior}=session;
  for(let i=1;i<ms/20;i++)mic.feed(.001,33);
  assert.equal(mic.requests.length,prior);
  mic.feed(.001,33);
  await preview(session);
 });
}
test('manual send can finish a 160 ms answer before the silence threshold',async t=>{
 const session=await start(t,'give me longer pauses');
 const {mic,prior}=session;
 assert.equal(mic.requests.length,prior);
 mic.elements.find(e=>e.dataset.action==='send').onclick();
 await preview(session);
});
