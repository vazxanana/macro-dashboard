import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';

async function waiting(t){
 const p=historyPage();
 p.bars[195].close=p.bars[188].close=9;
 await p.ask('compare the last two retests and trace both reversals');
 await p.ask('try the other side');
 assert.ok(tasks.traceChoiceToken(p.env));
 const mic=await talk35(false,{frameSize:320,speechChart:()=>p.state,
  traceChoice:()=>tasks.traceChoiceToken(p.env),receipt:q=>p.ask(q)});
 t.after(()=>mic.live.dispose());
 return {p,mic};
}
function word(mic,{manual=false,steady=false,n=8}={}){
 mic.scheduled.get(260)?.();
 for(let i=0;i<30;i++)mic.feed(.001,33);
 for(let i=0;i<n;i++){
  const x=steady?700:[540,810,1090,970,720,810,690,520,830][i];
  mic.feed(x/32768,x);
 }
 if(manual)mic.elements.find(e=>e.dataset.action==='send').onclick();
 else for(let i=0;i<30;i++)mic.feed(.001,33);
}
for(const [reply,side,manual,n] of [['Demand.','demand',false,8],['supply','supply',true,8],['first','supply',false,9],['second','demand',true,9],['both','both sides',false,8]]){
 test('brief answer '+reply+' only requests a preview',async t=>{
  const {p,mic}=await waiting(t);
  word(mic,{manual,n});
  assert.equal(mic.requests.length,1);
  mic.requests[0].finish(reply);await mic.flush();
  assert.deepEqual(mic.asked,[reply.toLowerCase().replace('.','')]);
  assert.match(mic.spoken.join(' '),new RegExp('checking '+side,'i'));
  assert.equal(p.layers.length,0);
  assert.equal(tasks.traceChoiceToken(p.env),null);
  word(mic);
  assert.equal(mic.requests.length,1);
 });
}
for(const reply of ['approve drawing','supply [noise]','demand then approve drawing','yes','supply or demand','']){
 test('brief answers reject unrelated or uncertain words '+reply,async t=>{
  const {p,mic}=await waiting(t);
  word(mic);mic.requests[0].finish(reply);await mic.flush();
  assert.deepEqual(mic.asked,[]);
  assert.ok(tasks.traceChoiceToken(p.env));
  assert.equal(p.layers.length,0);
 });
}
for(const [event,change] of [['expiry',p=>p.setNow(31000)],['edit',p=>p.ask('make it six candles')],
 ['switch',p=>p.state.market='nas100'],['change',p=>p.bars[81].low--],['cancel',p=>p.ask('never mind')]]){
 test('brief response arriving after '+event+' is ignored',async t=>{
  const {p,mic}=await waiting(t);
  word(mic);await change(p);
  mic.requests[0].finish('supply');await mic.flush();
  assert.deepEqual(mic.asked,[]);
  assert.equal(p.layers.length,0);
 });
}
for(const options of [{steady:true},{n:7}]){
 test('short background noise stays local '+JSON.stringify(options),async t=>{
  const {mic}=await waiting(t);word(mic,options);
  assert.equal(mic.requests.length,0);
 });
}
