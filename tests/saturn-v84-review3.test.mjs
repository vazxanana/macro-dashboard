import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const request='mark supply and demand zones over the last 20 candles';
const confirm='confirm supply 12 to 15.5 and demand 5 to 8 on panel 2';
async function preview(){
  const p=historyPage();
  p.state.activeChart=2;
  p.bars.splice(-10);
  p.bars[182].high=15.5;
  assert.match((await p.ask(request)).text,/supply 12 to 15\.5, demand 5 to 8/);
  assert.ok((await p.ask('review zone preview')).text.includes(confirm));
  assert.equal(p.layers.length,0);
  return p;
}

test('only the exact quoted prices render, anchored at the two actual pivots',async()=>{
  const p=await preview();
  for(const [old,wrong] of [['12','12.00000000000000001'],['15.5','15.49999999999999999'],['5 to 8','5.00000000000000001 to 8'],['8 on','8.0001 on']]){
    const answer=await p.ask(confirm.replace(old,wrong));
    assert.equal(answer.ok,false,answer.text);
    assert.equal(p.layers.length,0);
  }
  assert.ok((await p.ask(confirm)).ok);
  p.paint();
  assert.deepEqual(p.ops.filter(([op])=>op==='fillRect'),[
    ['fillRect',182,84.5,318,3.5],['fillRect',185,92,315,3]
  ]);
});

for(const [what,change] of Object.entries({
  panel:p=>p.state.activeChart=1,
  pivot:p=>p.bars[182].high=19,
  expiry:p=>p.setNow(31000),
  visibility:p=>p.cx.visible=()=>false,
  instance:p=>p.env.drawingChart=()=>({...p.cx})
})){
  test('zone confirmation rolls back a changed '+what+' during attachment',async()=>{
    const p=await preview();
    const attach=p.cx.series.attachPrimitive;
    let attempted=false;
    p.cx.series.attachPrimitive=layer=>{attach(layer);attempted=true;change(p);};
    const result=await p.ask(confirm);
    assert.ok(attempted);
    assert.equal(result.ok,false,result.text);
    assert.equal(p.layers.length,0);
  });
}

test('ordinary approval cannot attach a stale single-side edit',async()=>{
  const p=await preview();
  assert.ok((await p.ask('switch to demand')).ok);
  const attach=p.cx.series.attachPrimitive;
  p.cx.series.attachPrimitive=layer=>{attach(layer);p.bars[185].low=4;};
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
});
