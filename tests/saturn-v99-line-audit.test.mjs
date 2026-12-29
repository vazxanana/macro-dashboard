import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');

async function levels(){
  const p=historyPage();
  p.bars.splice(0,201,...Array.from({length:21},(_,i)=>({
    time:1700000000+i*3600,open:100,close:100,low:99,high:101,
    ...({3:{low:94},6:{high:106},9:{low:96},12:{high:104},15:{low:96}})[i]
  })));
  p.plan=q=>tasks.planContext(q,p.env)||tasks.plan(q);
  p.ok=async q=>{
    const steps=p.plan(q);assert.ok(steps,q);
    const r=await tasks.run(steps,p.env);assert.ok(r.ok,r.text);return r.text;
  };
  await p.ok('draw 2 support levels and 2 resistance levels over 20 bars');
  await p.ok('approve drawing');
  return p;
}

for(const q of ['connect support level 2 to resistance level 1','connect support two to resistance one',
  'please connect marked support level two to marked resistance level one']){
  test(q+' previews the exact two marked pivots before attachment',async()=>{
    const p=await levels();
    assert.match(await p.ok(q),/low 17 at 94, high 8 at 104/);
    assert.equal(p.layers.length,1);
    await p.ok('approve drawing');p.paint();
    assert.deepEqual(p.ops.filter(([op])=>op==='moveTo'||op==='lineTo'),[['moveTo',3,6],['lineTo',12,-4]]);
  });
}
for(const q of ['replace point two with first pivot of support one','please change point 2 to first support 1',
  'move the last point to first support level one']){
  test(q+' binds to the first repeat and invalidates a queued approval',async()=>{
    const p=await levels();
    await p.ok('connect support 2 to resistance 1');
    const queued=p.plan('approve drawing');
    assert.match(await p.ok(q),/first of 2.*low 11 at 96/);
    assert.equal((await tasks.run(queued,p.env)).ok,false);
    assert.equal(p.layers.length,1);
    await p.ok('approve drawing');p.paint();
    assert.deepEqual(p.ops.filter(([op])=>op==='moveTo'||op==='lineTo'),[['moveTo',3,6],['lineTo',9,4]]);
  });
}
test('ambiguous ranks never substitute a different marked point',async()=>{
  const p=await levels();
  const invalid=p.plan('connect support one or two to resistance one');
  assert.equal((await tasks.run(invalid,p.env)).ok,false);
  await p.ok('connect support two to resistance one');
  const changed=await p.ask('move the middle point to support one');
  assert.equal(changed.ok,false);
  assert.match(await p.ok('review marked line'),/low 17 at 94, high 8 at 104/);
  assert.equal(p.layers.length,1);
});
