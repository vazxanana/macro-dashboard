import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';

const request='compare the last two sup ply retests and trace both reversals';
const corrected=request.replace('sup ply','supply');

async function call(t,saved=false){
 const p=historyPage(),access=[],answers=[];
 p.bars[195].close=p.bars[188].close=9;
 const mic=await talk35(false,{frameSize:320,speechChart:()=>p.state,
  traceChoice:()=>tasks.traceChoiceToken(p.env),
  receipt:async q=>{
   const answer=await p.ask(q);
   answers.push(answer);
   return answer;
  },
  zoneSounds:(mode,market)=>{
   access.push([mode,market]);
   return mode==='list'&&saved&&market==='xau'?[{sound:'sup ply',side:'supply'}]:[];
  }});
 t.after(()=>mic.live.dispose());
 return {mic,p,access,answers};
}
async function prompt(mic){
 assert.match(await mic.voice(request),/supply or demand/i);
 assert.deepEqual(mic.asked,[]);
}
for(const [event,change] of [
 ['panel',state=>state.activeChart++],
 ['layout',state=>state.layout=2],
 ['market',state=>state.market='nas100'],
 ['timeframe',state=>state.frame='4h'],
 ['chart loading',state=>state.ready=false],
]){
 test('full reversal phrase cannot teach or dispatch on changed '+event,async t=>{
  const {p,mic,access}=await call(t);
  await prompt(mic);
  change(p.state);
  await mic.voice('remember supply');
  assert.deepEqual(mic.asked,[]);
  assert.equal(p.layers.length,0);
  assert.match(await mic.voice('review zone pronunciations'),/no saved zone pronunciations/i);
  assert.ok(access.every(([mode])=>mode==='list'));
 });
}
test('device pronunciation repairs only its own market and never approves the overlay',async t=>{
 const {p,mic,access,answers}=await call(t,true);
 await mic.voice(request);
 assert.deepEqual(mic.asked,[corrected]);
 assert.equal(answers.length,1);
 assert.match(answers[0].text,/preview.*historical supply.*historical supply.*approve drawing/i);
 assert.equal(p.layers.length,0);
 assert.ok(access.some(([mode,market])=>mode==='list'&&market==='xau'));
 p.state.market='nas100';
 assert.match(await mic.voice(request),/supply or demand/i);
 assert.deepEqual(mic.asked,[corrected]);
 assert.ok(access.some(([mode,market])=>mode==='list'&&market==='nas100'));
 assert.ok(access.every(([mode])=>mode==='list'));
 assert.equal(p.layers.length,0);
});
test('never mind dismisses a full spoken correction without drawing or learning',async t=>{
 const {p,mic,access}=await call(t);
 await prompt(mic);
 await mic.voice('never mind');
 assert.deepEqual(mic.asked,[]);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
 assert.match(await mic.voice('review zone pronunciations'),/no saved zone pronunciations/i);
 await prompt(mic);
 assert.ok(access.every(([mode])=>mode==='list'));
});
function brief(mic){
 mic.scheduled.get(260)?.();
 for(let i=0;i<30;i++)mic.feed(.001,33);
 for(const x of [540,810,1090,970,720,810,690,520])mic.feed(x/32768,x);
 for(let i=0;i<30;i++)mic.feed(.001,33);
}
for(const [word,side] of [['first','supply'],['second','demand'],['both','both'],['demand','demand']]){
 test('160 ms response rebuilds the original comparison for '+word,async t=>{
  const {p,mic,answers}=await call(t);
  await prompt(mic);
  brief(mic);
  assert.equal(mic.requests.length,2);
  mic.requests[1].finish(word);
  await mic.flush();
  assert.deepEqual(mic.asked,[request.replace('sup ply ',side==='both'?'':side+' ')]);
  assert.match(answers[0].text,/preview.*approve drawing/i);
  assert.equal(p.layers.length,0);
 });
}
test('approval and unclear audio cannot supply the missing word',async t=>{
 const {p,mic}=await call(t);
 await prompt(mic);
 assert.match(await mic.voice('approve drawing'),/supply or demand/i);
 brief(mic);mic.requests.at(-1).finish('supply [noise]');await mic.flush();
 assert.deepEqual(mic.asked,[]);
 assert.equal(p.layers.length,0);
 assert.match(await mic.voice('what did you hear?'),/sup ply.*5 candles.*both reversals/i);
 await mic.voice('supply');
 assert.deepEqual(mic.asked,[corrected]);
});
test('recover both a split retest and split side without losing the comparison method',async t=>{
 const {p,mic,answers}=await call(t);
 const phrase='compare the latest two sup ply re tests over five bars and trace the larger reversal';
 assert.match(await mic.voice(phrase),/supply or demand.*larger reversal/i);
 await mic.voice('go with supply');
 assert.deepEqual(mic.asked,[phrase.replace('sup ply re tests','supply retests')]);
 assert.match(answers[0].text,/Trace marker 1.*approve drawing/i);
 assert.equal(p.layers.length,0);
});
test('the most recent comparison replaces the earlier unfinished question',async t=>{
 const {mic}=await call(t);
 await prompt(mic);
 const next='compare the last two de man retests and trace the faster return';
 assert.match(await mic.voice(next),/de man.*faster return/i);
 await mic.voice('remember demand');
 assert.deepEqual(mic.asked,[next.replace('de man','demand')]);
 assert.doesNotMatch(await mic.voice('review zone pronunciations'),/sup ply/i);
});
test('a malformed window cannot teach a pronunciation',async t=>{
 const {mic}=await call(t);
 assert.match(await mic.voice(request.replace('and trace','over sixty candles and trace')),/1 to 50/i);
 assert.deepEqual(mic.asked,[]);
});
