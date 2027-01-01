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
test('navigate by kind, compare without losing the event and return to it',async()=>{
 const p=await approved();
 p.append(14,5);p.append(15,5);p.append(10,200);p.append(8,200);
 await p.say('first breakout after the match box');
 assert.match(await p.say('what failed there?'),/missed conditions.*VOLUME > 100.*5/);
 assert.match(await p.say('how far outside was it'),/3 price units above.*beyond high 4/);
 assert.match(await p.say('how long until it came back'),/Next return after 2 completed intervals/);
 assert.match(await p.say('when did the conditions recover after that'),/Next recovery after 2 completed intervals/);
 assert.match(await p.say('compare it with the next breakout'),/Close down 6.*missed → met.*Selection unchanged/s);
 assert.match(await p.say('repeat that event'),/breakout 1 of 2/);
 assert.match(await p.say('show me the next one'),/breakout 2 of 2.*close 8/);
 assert.equal((await p.ask('next breakout')).ok,false);
 assert.match(await p.say('previous return'),/return 1 of 1/);
 assert.match(await p.say('back to that event'),/breakout 2 of 2/);
 assert.equal(p.layers.length,1);
});
test('new candles preserve a selection while historical edits invalidate it',async()=>{
 const p=await approved();p.append(14,undefined);
 await p.say('first breakout after the match box');
 assert.match(await p.say('what was missing there'),/Volume unavailable/);
 assert.match(await p.say('what failed there'),/none.*1 unresolved/);
 p.append(10,200);
 assert.match(await p.say('what changed since then'),/unknown → met/);
 assert.match(await p.say('next return'),/close 10 inside/);
 p.bars.at(-2).volume=50;
 assert.equal((await p.ask('what still held there')).ok,false);
});
test('deferred questions cannot silently move to a different selection or panel',async()=>{
 const p=await approved();p.append(14,200);p.append(9,5);
 await p.say('first breakout after the match box');
 const prior=tasks.planContext('next return',p.env);
 await p.say('next candle');
 assert.equal((await tasks.run(prior,p.env)).ok,false);
 p.state.activeChart=2;
 assert.equal((await p.ask('what changed there')).ok,false);
});
