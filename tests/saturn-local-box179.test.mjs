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
test('note match boxes use raw UTC evidence and display coordinates, then undo',async()=>{
 const p=await review(3600);
 const utc=new Date(p.bars[196].time*1000).toISOString().slice(0,19).replace('T',' ');
 const preview=p.say('preview box around the longest matching run');
 assert.match(preview,/2 of 2 completed candles matched.*approve drawing/s);
 assert.ok(preview.includes(utc));
 assert.equal(p.layers.length,0);
 p.reader.reset();
 assert.equal((await p.ask('approve drawing')).ok,true);
 p.paint();
 assert.ok(p.ops.some(op=>op[0]==='rect'&&op[1]===196.5&&op[3]===2));
 await p.ask('undo Saturn drawing');
 assert.equal(p.layers.length,0);
});
test('one candle has visible width and nonconsecutive spans disclose intervening candles',async()=>{
 const p=await review();
 assert.match(p.say('preview box around this matching run'),/1 of 1 completed/);
 assert.match(p.say('preview box around the first matching run'),/pending drawing/);
 assert.equal((await p.ask('approve drawing')).ok,true);
 p.paint();assert.ok(p.ops.some(op=>op[0]==='rect'&&op[3]===1));
 const q=await review();
 assert.match(q.say('preview box around the last 3 matches'),/3 of 4 completed.*1 intervening candle/s);
 await q.ask('cancel drawing preview');
 assert.equal((await q.ask('approve drawing')).ok,false);
 assert.equal(q.layers.length,0);
});
test('revalidate volume history, permission, attachment and original preview age',async()=>{
 for(const change of [p=>p.bars[196].volume=1,p=>p.deny(),p=>p.setNow(31000),
  p=>{const attach=p.cx.series.attachPrimitive;p.cx.series.attachPrimitive=l=>{attach(l);p.bars[195].volume=999;};}]){
  const p=await review();
  assert.match(p.say('preview box around the first matching run'),/approve drawing/);
  change(p);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
 }
});
