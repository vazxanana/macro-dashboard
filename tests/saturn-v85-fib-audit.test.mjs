import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function preview(){
  const p=historyPage();
  p.bars.splice(0,181);
  p.bars.forEach((b,i)=>Object.assign(b,{open:100,close:101,low:90,high:110},
    ({4:{low:80},10:{high:120},12:{low:85},16:{high:115}})[i]));
  p.ok=async q=>{
    const r=await p.ask(q);
    assert.ok(r.ok,q+' • '+r.text);
    return r.text;
  };
  await p.ok('draw fibonacci retracement over the last 20 candles');
  assert.match(await p.ok('review fib anchors'),/A low 80.*15 bars ago.*B high 120.*9 bars ago/);
  return p;
}

function assertGeometry(p,start,levels,labels){
  assert.equal(p.layers.length,1);
  p.ops.length=0;
  p.paint();
  const lines=p.ops.filter(([op])=>op==='moveTo');
  assert.equal(lines.length,levels.length);
  for(const [i,price] of levels.entries()){
    assert.equal(lines[i][1],181+start);
    assert.ok(Math.abs((100-lines[i][2])-price)<1e-8,JSON.stringify(lines[i]));
  }
  assert.deepEqual(p.ops.filter(([op])=>op==='fillText').map(op=>op[1]),labels);
}

const edit='set fib anchors from low 7 bars ago to high 3 bars ago';
test('reverse, undo, redo and confirm paint every falling projection and autoscale bound',async()=>{
  const p=await preview();
  for(const q of [edit,'switch to extensions','reverse the swing','undo fib edit','redo fib edit'])await p.ok(q);
  assert.equal(p.layers.length,0);
  await p.ok('confirm fib extensions from 115 to 85 on panel 1');
  assertGeometry(p,12,[76.84,66.46,55,36.46],['127.2%','161.8%','200%','261.8%']);
  const scale=p.cx.chart.timeScale();
  scale.getVisibleRange=()=>({to:p.bars.at(-1).time});
  const range=p.layers[0].autoscaleInfo().priceRange;
  assert.ok(Math.abs(range.minValue-36.46)<1e-8&&Math.abs(range.maxValue-76.84)<1e-8);
});

test('edits pin a specific candle even if a later candle ties its price',async()=>{
  const p=await preview();
  await p.ok(edit);
  p.bars.at(-1).high=115;
  assert.match(await p.ok('review fib anchors'),/B high 115.*3 bars ago/);
  await p.ok('approve drawing');
  assertGeometry(p,12,[115,107.92,103.54,100,96.46,91.42,85],['0%','23.6%','38.2%','50%','61.8%','78.6%','100%']);
});

for(const q of ['review fib anchors','approve drawing','confirm fib retracement from 80 to 120 on panel 1']){
  test('automatic anchor cannot silently jump to a later equal high during '+q,async()=>{
    const p=await preview();
    p.bars.at(-1).high=120;
    const reply=await p.ask(q);
    assert.equal(reply.ok,false,reply.text);
    assert.equal(p.layers.length,0);
  });
}

test('a late tie introduced by attachment invalidates automatic anchor identity',async()=>{
  const p=await preview();
  const attach=p.cx.series.attachPrimitive;
  p.cx.series.attachPrimitive=l=>{attach(l);p.bars.at(-1).high=120;};
  const reply=await p.ask('approve drawing');
  assert.equal(reply.ok,false,reply.text);
  assert.equal(p.layers.length,0);
});
