import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const command='draw two support and two resistance levels over 40 bars';
async function preview(scale=1){
  const p=historyPage();
  p.bars.splice(0,160);
  for(const [i,b] of p.bars.entries()){
    Object.assign(b,{open:100,close:100,high:101,low:99},({
      4:{low:95},8:{high:104},12:{low:94},16:{high:108},20:{low:95},
      24:{high:111},28:{low:90},32:{high:104},40:{high:150,low:50}
    })[i]);
    for(const k of ['open','high','low','close'])b[k]/=scale;
  }
  p.cx.series.priceToCoordinate=v=>200-v*scale;
  p.plan=q=>tasks.planContext(q,p.env)||tasks.plan(q);
  p.ok=async q=>{
    const reply=await p.ask(q);
    assert.ok(reply.ok,q+' • '+reply.text);
    return reply.text;
  };
  await p.ok(command);
  return p;
}

for(const q of ['approve drawing','confirm levels on panel 1 support 1 at 95, support 2 at 94, resistance 1 at 104, resistance 2 at 108']){
  test('a queued '+q+' is bound to the exact preview',async()=>{
    const p=await preview();
    const plan=p.plan(q);
    await p.ok('remove support 1');
    const reply=await tasks.run(plan,p.env);
    assert.equal(reply.ok,false,reply.text);
    assert.equal(p.layers.length,0);
    await p.ok('approve drawing');
    p.paint();
    assert.deepEqual(p.ops.filter(([op])=>op==='moveTo'),[['moveTo',172,106],['moveTo',168,96],['moveTo',176,92]]);
  });
}

test('a queued generic levels approval cannot attach a later range box',async()=>{
  const p=await preview(),plan=p.plan('approve drawing');
  await p.ok('cancel level preview');
  await p.ok('draw a box around the last 12 candles');
  const stale=await tasks.run(plan,p.env);
  assert.equal(stale.ok,false,stale.text);
  assert.equal(p.layers.length,0);
  await p.ok('approve drawing');
  assert.equal(p.layers.length,1);
});

test('small decimal pivots can be selected by exact price and rendered with the quoted decimal',async()=>{
  const p=await preview(1e9);
  await p.ok('keep only support at 0.000000095');
  const phrase='confirm levels on panel 1 support 1 at 0.000000095';
  assert.ok((await p.ok('review levels')).includes(phrase));
  assert.equal((await p.ask(phrase+'01')).ok,false);
  await p.ok(phrase);
  p.paint();
  assert.deepEqual(p.ops.filter(([op])=>op==='moveTo'),[['moveTo',164,105]]);
  assert.deepEqual(p.ops.filter(([op])=>op==='fillText').map(op=>op[1]),['S1 0.000000095']);
});

test('ranked pivots preserve original coordinates and ranks after chart advances',async()=>{
  const p=await preview();
  await p.ok('keep only resistance 3');
  await p.ok('add support 1');
  await p.ok('approve drawing');
  p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
  p.paint();
  assert.deepEqual(p.ops.filter(([op])=>op==='moveTo'),[['moveTo',164,105],['moveTo',184,89]]);
  assert.deepEqual(p.ops.filter(([op])=>op==='fillText').map(op=>op[1]),['S1 95','R3 111']);
});

test('switching panel during attachment invalidates selected levels',async()=>{
  const p=await preview();
  const attach=p.cx.series.attachPrimitive;
  p.cx.series.attachPrimitive=l=>{attach(l);p.state.activeChart=2;};
  const reply=await p.ask('approve drawing');
  assert.equal(reply.ok,false,reply.text);
  assert.equal(p.layers.length,0);
});
