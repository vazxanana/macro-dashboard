import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
async function review(tz=0,many=false){
 const p=historyPage(),bars=p.bars;
 for(const [i,b] of bars.entries())b.volume=(many?i%2===1:[196,197,199].includes(i))?200:5;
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
 say(many?'check the last 20 candles':'check the last 6 candles');
 return {...p,reader,say,deny:()=>allowed=false};
}
test('explain run boundaries and preview another run without moving the approval target',async()=>{
 const p=await review(3600);
 p.say('preview box around the longest matching run');
 assert.match(p.say('why this box'),/Longest matching run.*run 1 of 2.*VOLUME > 100.*Previous candle.*missed.*Following candle.*missed/s);
 assert.match(p.say('list matching runs'),/2 runs.*Run 1.*Run 2/s);
 assert.match(p.say('show the box extremes'),/high .*touches.*low .*touches/s);
 assert.match(p.say('what if we use the next matching run'),/candles 2 → 1.*Preview unchanged/);
 p.reader.reset();
 assert.equal((await p.ask('approve drawing')).ok,true);
 p.paint();assert.ok(p.ops.some(op=>op[0]==='rect'&&op[3]===2));
});
test('box revisions preserve the first approval deadline and history',async()=>{
 const p=await review();
 p.say('preview box around the first matching run');
 p.setNow(21000);
 assert.match(p.say('use run two instead'),/1 of 1 completed.*10 seconds/);
 assert.match(p.say('undo box revision'),/2 of 2 completed/);
 assert.match(p.say('compare this box with the shortest run'),/Preview unchanged/);
 assert.match(p.say('redo box revision'),/1 of 1 completed/);
 assert.match(p.say('restore original match box'),/2 of 2 completed/);
 p.setNow(31000);
 assert.match(p.say('use the last run instead'),/expired or changed/);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('explain intervening misses and refuse to revise against changed volume',async()=>{
 const p=await review();
 p.say('preview box around the last 3 matches');
 assert.match(p.say('which candles did not match'),/1 intervening.*VOLUME > 100.*missed.*5/s);
 assert.match(p.say('use run nine instead'),/Choose a run from 1 to 2/);
 p.bars[198].volume=200;
 assert.match(p.say('use run one instead'),/expired or changed/);
 assert.equal((await p.ask('approve drawing')).ok,false);
});
test('retain chronological numbering when paging through runs and gaps',async()=>{
 const p=await review(0,true);
 p.say('preview box around the last 10 matches');
 assert.match(p.say('list matching runs'),/Showing 9 to 10.*Run 10/s);
 assert.match(p.say('earlier matching runs'),/Showing 1 to 8.*Run 1 /s);
 assert.match(p.say('which candles did not match'),/9 intervening misses.*Showing 1 to 8/);
 assert.match(p.say('later intervening misses'),/Showing 9 to 9/);
 assert.match(p.say('later matching runs'),/Showing 9 to 10/);
});
