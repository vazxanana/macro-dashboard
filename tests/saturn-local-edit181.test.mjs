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
async function breakout(){
 const p=await approved();
 p.append(14,5);p.append(15,5);p.append(10,200);p.append(8,200);
 await p.say('first breakout after the match box');
 return p;
}
test('natural recovery and endpoint questions retain the original time limit',async()=>{
 const p=await breakout();
 assert.match(await p.say('Box the candles until my conditions recover.'),/Breakout close 14.*Recovery close 10.*3 candles/);
 assert.match(await p.say('Why did you choose those endpoints?'),/conditions missed.*conditions met.*close change -4/s);
 p.setNow(21000);
 assert.match(await p.say('use a body box'),/high 15.*low 10.*10 seconds/);
 assert.match(await p.say('switch to a line'),/Match line/);
 assert.match(await p.say('use high and low'),/Breakout high 15.*Recovery low 9/);
 assert.match(await p.say('measure the event preview'),/close change -4/);
 assert.match(await p.say('compare this event drawing with the original'),/Match box.*Current.*Match line/s);
 p.setNow(31000);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,1);
});
test('what-if edits and rejected destinations leave the existing choice intact',async()=>{
 const p=await breakout();
 await p.say('mark that breakout');
 assert.equal((await p.ask('make it a line')).ok,false);
 assert.match(await p.say('end at the next return'),/Match line.*Return close 10/);
 assert.match(await p.say('what if we use the high and the low'),/What if.*high 15.*low 9.*unchanged/);
 assert.equal((await p.ask('end at the fourth return')).ok,false);
 assert.match(await p.say('review event drawing'),/Breakout close 14.*Return close 10/);
 await p.say('approve drawing');
 p.paint();assert.ok(p.ops.some(o=>o[0]==='lineTo'&&o[2]===90));
});
test('real changes invalidate captured approvals and create reversible edits',async()=>{
 const p=await breakout();
 await p.say('draw a line from there to the next return');
 const prior=tasks.planContext('approve drawing',p.env);
 await p.say('use the first anchor high');
 assert.equal((await tasks.run(prior,p.env)).ok,false);
 assert.match(await p.say('undo event edit'),/Breakout close 14/);
 assert.match(await p.say('use a box?'),/Preview unchanged/);
 assert.match(await p.say('redo event edit'),/Breakout high 15/);
 assert.match(await p.say('reset event drawing edit'),/Breakout close 14/);
 assert.match(await p.say('make it a marker'),/Match marker/);
 await p.say('cancel event annotation');
 assert.equal(p.layers.length,1);
});
