import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const compare='which side had stronger retests';
const mark='mark the strongest retest on each side';

async function waiting(){
 const p=historyPage();
 assert.ok((await p.ask(compare)).ok);
 const preview=await p.ask(mark);
 assert.match(preview.text,/preview.*approve drawing/i);
 assert.equal(p.layers.length,0);
 const queued=tasks.planContext('keep only demand',p.env);
 assert.ok(queued?.length,'Missing ranked selection edit');
 return {...p,queued};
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
 ['changed selected retest',p=>p.bars[179].low--],
 ['revised recent result',p=>p.bars[184].low--],
 ['revised older retest',p=>p.bars[114].high++],
 ['revised lookback candle',p=>p.bars[81].low--],
 ['new candle',p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600})],
 ['changed sample',async p=>assert.ok((await p.ask('exclude overlaps')).ok)],
 ['changed metric',async p=>assert.ok((await p.ask('compare holds instead')).ok)]
])test('queued demand-only edit rejects '+event,async()=>{
 const p=await waiting();
 await change(p);
 const before=structuredClone(p.bars);
 const answer=await tasks.run(p.queued,p.env);
 assert.equal(answer.ok,false,answer.text);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,false,approval.text);
 assert.equal(p.layers.length,0);
 assert.deepEqual(p.bars,before);
});

for(const [rank,indices] of [['weakest',[185,194]],['strongest',[179,182]]]){
 test('late demand-only edit leaves a newer '+rank+' preview intact',async()=>{
  const p=await waiting();
  p.setNow(2000);
  const next=await p.ask('mark the '+rank+' retest on each side');
  assert.match(next.text,/preview.*approve drawing/i);
  const stale=await tasks.run(p.queued,p.env);
  assert.equal(stale.ok,false,stale.text);
  assert.equal(p.layers.length,0);
  const approval=await p.ask('approve drawing');
  assert.equal(approval.ok,true,approval.text);
  assert.equal(p.layers.length,1);
  p.paint();
  const retests=p.ops.filter(op=>op[0]==='fillText'&&/^Retest /.test(op[1]));
  assert.deepEqual(retests.map(op=>op[2]-8).sort((a,b)=>a-b),indices);
 });
}

test('a late demand-only edit preserves the original approval deadline',async()=>{
 const p=await waiting();
 p.setNow(30900);
 p.bars.at(-1).high++;
 const answer=await tasks.run(p.queued,p.env);
 assert.equal(answer.ok,true,answer.text);
 assert.match(answer.text,/historical demand.*approve drawing/i);
 assert.doesNotMatch(answer.text,/historical supply/i);
 assert.equal(p.layers.length,0);
 p.setNow(31000);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,false,approval.text);
 assert.equal(p.layers.length,0);
});
test('questions retain the selection and a new ranking replaces the redo branch',async()=>{
 const p=await waiting();
 assert.ok((await p.ask('why those markers')).ok);
 assert.match((await p.ask('keep only supply')).text,/Historical supply/);
 assert.match((await p.ask('use the weakest instead')).text,/Weakest.*Historical supply/i);
 assert.ok((await p.ask('undo that edit')).ok);
 assert.match((await p.ask('use the typical instead')).text,/Closest to the median.*Historical supply/i);
 assert.equal((await p.ask('redo that edit')).ok,false);
 assert.equal((await p.ask('keep only marker two')).ok,false);
 assert.ok((await p.ask('approve drawing')).ok);
 assert.equal(p.layers.length,1);
});
