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
test('stage, explain and approve an exact close connector in a shifted time zone',async()=>{
 const p=await breakout();
 const preview=await p.say('draw a line from there to the next return');
 assert.match(preview,/Breakout close 14.*Return close 10.*approve drawing/);
 assert.ok(preview.includes(new Date(p.bars[200].time*1000).toISOString().slice(0,19).replace('T',' ')));
 assert.equal(p.layers.length,1);
 const why=await p.say('why these endpoints');
 assert.match(why,/conditions missed.*conditions met.*2 completed intervals.*close change -4/s);
 await p.say('approve drawing');
 assert.equal(p.layers.length,2);
 p.paint();
 assert.ok(p.ops.some(o=>o[0]==='moveTo'&&o[1]===201&&o[2]===86));
 assert.ok(p.ops.some(o=>o[0]==='lineTo'&&o[1]===203&&o[2]===90));
 await p.say('undo Saturn drawing');assert.equal(p.layers.length,1);
});
test('draw inclusive wick boxes and keep the source box on cancel',async()=>{
 const p=await breakout();
 assert.match(await p.say('draw a box from there to the next recovery'),/3 candles.*high 16.*low 9/);
 await p.say('cancel event annotation');
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,1);
 await p.say('first breakout after the match box');
 await p.say('draw a box from there to the next recovery');
 await p.say('approve drawing');p.paint();
 assert.ok(p.ops.some(o=>o[0]==='rect'&&o[1]===200.5&&o[3]===3&&o[4]===7));
});
test('reject mismatched types, absent destinations and revised evidence',async()=>{
 const p=await breakout();
 assert.equal((await p.ask('mark that return')).ok,false);
 await p.say('mark that breakout');
 p.bars[200].volume=500;
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,1);
 const q=await breakout();
 await q.say('next breakout');
 assert.equal((await q.ask('draw a line from there to the next return')).ok,false);
 assert.match(await q.say('draw a line from there to the previous return'),/Return close 10.*Breakout close 8/);
 q.deny();assert.equal((await q.ask('approve drawing')).ok,false);
});
test('attachment rechecks volume and an explanation does not extend the deadline',async()=>{
 const p=await breakout();
 await p.say('mark that event');
 p.setNow(26000);
 assert.match(await p.say('review event drawing'),/5 seconds left/);
 p.setNow(31000);
 assert.equal((await p.ask('approve drawing')).ok,false);
 const q=await breakout();
 await q.say('mark that event');
 const attach=q.cx.series.attachPrimitive;
 q.cx.series.attachPrimitive=l=>{attach(l);q.bars[201].volume=222;};
 assert.equal((await q.ask('approve drawing')).ok,false);
 assert.equal(q.layers.length,1);
});
