import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const question='which side had stronger retests';
const mark='mark the strongest retest on each side';

async function reviewed(){
 const p=historyPage();
 const result=await p.ask(question);
 assert.equal(result.ok,true,result.text);
 assert.match(result.text,/median/i);
 const queued=tasks.planContext(mark,p.env);
 assert.ok(queued?.length,'Missing contextual marker selection');
 assert.equal(p.layers.length,0);
 return {...p,queued};
}
async function preview(p){
 const result=await tasks.run(p.queued,p.env);
 assert.equal(result.ok,true,result.text);
 assert.match(result.text,/approve drawing/i);
 assert.equal(p.layers.length,0);
}

for(const [event,change] of [
 ['expiry',p=>p.setNow(31000)],
 ['clock rollback',p=>p.setNow(999)],
 ['replay',p=>p.cx.replay=()=>true],
 ['panel switch',p=>p.state.activeChart++],
 ['layout change',p=>p.state.layout=2],
 ['timeframe switch',p=>p.state.frame='4h'],
 ['market change',p=>p.state.market='nas100'],
 ['chart loading',p=>p.state.ready=false],
 ['chart replacement',p=>p.env.drawingChart=()=>({...p.cx})],
 ['timezone change',p=>p.cx.TZ++],
 ['revised recent candle',p=>p.bars[185].low--],
 ['revised older retest',p=>p.bars[114].high++],
 ['revised lookback candle',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ...['exclude overlaps','compare holds instead','compare closes instead','what about ten bars',question].map(q=>
  [q,async p=>{
   const result=await p.ask(q);
   assert.equal(result.ok,true,result.text);
  }])
]){
 for(const phase of ['selection','approval']){
  test('strongest retest '+phase+' rejects stale evidence after '+event,async()=>{
   const p=await reviewed();
   if(phase==='approval')await preview(p);
   await change(p);
   const before=structuredClone(p.bars);
   if(phase==='selection'){
    const result=await tasks.run(p.queued,p.env);
    assert.equal(result.ok,false,result.text);
   }
   const approval=await p.ask('approve drawing');
   assert.equal(approval.ok,false,approval.text);
   assert.equal(p.layers.length,0);
   assert.deepEqual(p.bars,before);
  });
 }
}

test('delayed strongest retest preview does not extend the comparison lifetime',async()=>{
 const p=await reviewed();
 p.setNow(30900);
 await preview(p);
 p.setNow(31000);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,false,approval.text);
 assert.equal(p.layers.length,0);
});

for(const [event,query,summary] of [
 ['a tie on hold rate','compare holds instead',/tied on hold rate/i],
 ['a short sample without completed results on both sides',question+' over the last 10 candles after 6 bars',/need completed retests on both sides/i]
])test('no winning-side marker after '+event,async()=>{
 const p=historyPage();
 if(query==='compare holds instead')assert.ok((await p.ask(question)).ok);
 const comparison=await p.ask(query);
 assert.match(comparison.text,summary);
 const choice=tasks.planContext('mark the strongest retest on the winning side',p.env);
 assert.ok(choice?.length,'Missing contextual winning-side selection');
 const result=await tasks.run(choice,p.env);
 assert.equal(result.ok,false,result.text);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('winner changes with the measure and latest ignores pending observations',async()=>{
 const p=historyPage();
 await p.ask('which side had stronger retests');
 const winner='mark the strongest retest on the winning side';
 assert.match((await p.ask(winner)).text,/Historical supply/);
 await p.ask('compare closes instead');
 assert.match((await p.ask(winner)).text,/directional closing move.*Historical demand/i);
 const latest=await p.ask('mark the latest retest on each side');
 assert.match(latest.text,/Historical demand.*Historical supply/);
 assert.equal(p.layers.length,0);
});
test('single-side choice can be approved and removed on its own',async()=>{
 const p=historyPage();
 await p.ask('which side had stronger retests');
 const preview=await p.ask('mark the strongest supply retest');
 assert.match(preview.text,/Historical supply/);
 assert.doesNotMatch(preview.text,/Historical demand/);
 assert.ok((await p.ask('approve drawing')).ok);
 assert.equal(p.layers.length,1);
 assert.ok((await p.ask('undo Saturn drawing')).ok);
 assert.equal(p.layers.length,0);
});
test('hold-based selection reports an observed outcome and respects exclusions',async()=>{
 const p=historyPage();
 await p.ask('which side had stronger retests');
 await p.ask('exclude overlaps');
 await p.ask('compare holds instead');
 const preview=await p.ask('mark the typical demand retest');
 assert.match(preview.text,/demand held.*overlaps excluded.*historical demand/i);
 assert.ok((await p.ask('approve drawing')).ok);
 assert.equal(p.layers.length,1);
});
test('fractional prices keep the latest of two central moves',async()=>{
 const p=historyPage();
 for(const bar of p.bars)for(const k of ['open','high','low','close'])bar[k]*=0.071;
 assert.match((await p.ask('which side had stronger retests')).text,/median 0.3195/);
 const preview=await p.ask('mark the typical supply retest');
 const latest=new Date(p.bars[194].time*1000).toISOString().slice(0,19).replace('T',' ');
 assert.ok(preview.text.includes(latest),preview.text);
});
test('early zoom retains pending approval and marker context',async()=>{
 const p=await reviewed();
 await preview(p);
 assert.match((await p.ask('zoom to marker one')).text,/approve/i);
 assert.ok((await p.ask('approve drawing')).ok);
 assert.ok(tasks.planContext('zoom to marker one',p.env)?.length);
});
