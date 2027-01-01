import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
async function review(tz=0){
 const p=historyPage(),bars=p.bars;
 for(const [i,b] of bars.entries())b.volume=[196,197,199].includes(i)?200:5;
 p.state.indicators=[];
 p.cx.TZ=tz;
 p.cx.bars=()=>bars.map(b=>({...b,time:b.time+tz}));
 let view,allowed=true;
 const reader=tasks.sourceReader({chartStudies:()=>p.state,drawingWorld:()=>p.env,
  chartCandles:()=>({state:p.state,bars,seconds:3600}),allowed:()=>allowed,clock:()=>1700900000000,
  storage:()=>null,paint:v=>view=v,lookup:async()=>({references:[
   {file:'Guide',offset:0,excerpt:'Momentum. Gold H1 volume above 100.'}
  ]})});
 reader.handle('search my notes for momentum');await new Promise(resolve=>setImmediate(resolve));
 const say=q=>{assert.equal(reader.handle(q),true,q);return view.status;};
 say('check the last 6 candles');
 return {...p,reader,say,deny:()=>allowed=false};
}
async function approved(){
 const p=await review(3600);
 const {bars,env}=p;
 let permission=true;
 env.matchEvidenceAllowed=()=>permission;
 assert.match(p.say('preview box around the first matching run'),/2 of 2/);
 p.reader.reset();
 assert.equal((await p.ask('approve drawing')).ok,true);
 const append=(close,volume,low=close-1,high=close+1)=>{
  const last=bars.at(-1);
  Object.assign(last,{open:close,high,low,close,volume});
  bars.push({...last,time:last.time+3600,high:999,close:999});
 };
 const say=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;};
 return {...p,append,say,deny:()=>permission=false};
}
test('trace original predicates after approval across missing volume and later closes',async()=>{
 const p=await approved();
 p.append(14,undefined);
 p.append(15,5);
 p.append(10,200);
 const summary=await p.say('what happened after the match box');
 assert.match(summary,/5 later candles.*1 breakout, 1 return.*2 recoveries/s);
 assert.match(await p.say('first breakout after the match box'),/close 14 above.*unknown.*Volume unavailable/s);
 assert.match(await p.say('first return after the match box'),/close 10 inside.*conditions met/);
 assert.match(await p.say('do the match box conditions still hold'),/VOLUME > 100.*200.*met/);
 assert.match(await p.say('show match box recovery two'),/recovery 2 of 2/);
 assert.doesNotMatch(summary,/999/);
 assert.equal(p.layers.length,1);
});
test('distinguish wick breaks from closes and report sides independently',async()=>{
 const p=await approved();
 p.append(10,150,7,13);p.append(8,150);p.append(14,150);p.append(9,150);
 assert.match(await p.say('show match box wick breaks'),/upper and lower wick outside/);
 assert.match(await p.say('compare match box breakouts'),/above • breaks 1.*below • breaks 1/s);
 assert.match(await p.say('first return after the match box'),/close 9 inside/);
 assert.match(await p.say('show match box conditions'),/VOLUME > 100/);
});
test('reject stale rules and price evidence after session or chart changes',async()=>{
 const p=await approved();
 p.bars[20].volume=700;
 assert.equal((await p.ask('show match box exceptions')).ok,false);
 const q=await approved();q.deny();
 assert.equal((await q.ask('show match box conditions')).ok,false);
 const r=await approved();
 const steps=tasks.planContext('what happened after the match box',r.env);
 r.append(14,200);
 assert.equal((await tasks.run(steps,r.env)).ok,false);
});
