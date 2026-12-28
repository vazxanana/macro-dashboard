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
 const queued=tasks.planContext('why those markers',p.env);
 assert.ok(queued?.length,'Missing contextual marker explanation');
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
])test('queued marker explanation rejects '+event,async()=>{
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
 test('late marker explanation leaves a newer '+rank+' preview intact',async()=>{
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

test('a late valid question leaves the original approval deadline in place',async()=>{
 const p=await waiting();
 p.setNow(30900);
 p.bars.at(-1).high++;
 const answer=await tasks.run(p.queued,p.env);
 assert.equal(answer.ok,true,answer.text);
 p.setNow(31000);
 const approval=await p.ask('approve drawing');
 assert.equal(approval.ok,false,approval.text);
 assert.equal(p.layers.length,0);
});
test('identify the marker by side and explain how ties were resolved',async()=>{
 const p=await waiting();
 const why=await p.ask('why the supply marker');
 assert.match(why.text,/Marker 2.*supply.*latest of .* tied/i);
 assert.ok((await p.ask('approve drawing')).ok);
});
test('explain exclusions, then dismiss only the preview',async()=>{
 const p=historyPage();
 await p.ask(compare);
 await p.ask('exclude overlaps');
 await p.ask(mark);
 assert.match((await p.ask('what did you exclude')).text,/1 pending.*5 overlapping/i);
 assert.ok((await p.ask('cancel preview')).ok);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,0);
});
test('asking about a missing second marker leaves the first available',async()=>{
 const p=historyPage();
 await p.ask(compare);
 await p.ask('mark the strongest supply retest');
 assert.equal((await p.ask('why marker two')).ok,false);
 assert.match((await p.ask('why marker one')).text,/supply/i);
 assert.ok((await p.ask('approve drawing')).ok);
});
