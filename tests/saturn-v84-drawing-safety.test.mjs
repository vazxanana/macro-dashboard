import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function preview(command){
  const p=historyPage();
  for(const q of ['review setup streak over last twenty bars','select candles 1 to 5']){
    const reply=await p.ask(q);
    assert.ok(reply.ok,reply.text);
  }
  const reply=await p.ask(command);
  assert.match(reply.text,/approve drawing/i);
  assert.equal(p.layers.length,0);
  return p;
}

for(const [field,next] of [['market','nas'],['frame','4h'],['activeChart',2]]){
  for(const command of ['draw a box around them','connect their highs','draw fibonacci on them']){
    test(command+' requires a fresh preview after approval on a different '+field,async()=>{
      const p=await preview(command);
      const original=p.state[field];
      p.state[field]=next;
      const rejected=await p.ask('approve drawing');
      assert.equal(rejected.ok,false,rejected.text);
      assert.match(rejected.text,/chart changed|expired/i);
      assert.equal(p.layers.length,0);
      p.state[field]=original;
      assert.equal((await p.ask('approve drawing')).ok,false);
      assert.equal(p.layers.length,0);
      await p.ask('review setup streak over last twenty bars');
      await p.ask('select candles 1 to 5');
      assert.match((await p.ask(command)).text,/approve drawing/i);
      assert.equal((await p.ask('approve drawing')).ok,true);
      assert.equal(p.layers.length,1);
    });
  }
  test('event marker approval after changing '+field+' preserves the source overlay',async()=>{
    const p=await preview('draw a box around them');
    assert.ok((await p.ask('approve drawing')).ok);
    const source=p.layers[0];
    assert.ok((await p.ask('review the box')).ok);
    assert.match((await p.ask('mark the last event')).text,/approve drawing/i);
    p.state[field]=next;
    assert.equal((await p.ask('approve drawing')).ok,false);
    assert.equal(p.layers.length,1);
    assert.equal(p.layers[0],source);
  });
  test('a '+field+' switch during attachment rolls back the sample overlay',async()=>{
    const p=await preview('draw fibonacci on them');
    const attach=p.cx.series.attachPrimitive;
    let attached=false;
    p.cx.series.attachPrimitive=layer=>{attached=true;attach(layer);p.state[field]=next;};
    const reply=await p.ask('approve drawing');
    assert.ok(attached);
    assert.equal(reply.ok,false,reply.text);
    assert.equal(p.layers.length,0);
  });
}

test('a replaced chart instance with identical settings cannot receive the earlier preview',async()=>{
  const p=await preview('connect their highs');
  const other=historyPage();
  p.env.drawingChart=()=>other.cx;
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
  assert.equal(other.layers.length,0);
});
