import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

async function preview(volume=false){
  const p=historyPage();
  p.bars.forEach((b,i)=>{b.volume=i+1;});
  p.ok=async q=>{
    const r=await p.ask(q);
    assert.ok(r.ok,q+' • '+r.text);
    return r.text;
  };
  await p.ok('add a custom EMA 50 on close');
  await p.ok('approve drawing');
  p.original=p.layers[0];
  await p.ok('change custom EMA 50 to 24');
  if(volume)await p.ok('switch it to VWMA');
  return p;
}

for(const [field,change] of Object.entries({
  'revised completed close':p=>p.bars.at(-2).close=10.25,
  'hidden chart':p=>p.cx.visible=()=>false,
  'expired edit':p=>p.setNow(31000),
  'revised VWMA weight':p=>p.bars.at(-2).volume=1,
  'panel change':p=>p.state.activeChart=2
})){
  test('replacement retains its source after '+field+' during attachment',async()=>{
    const p=await preview(field.includes('VWMA'));
    const attach=p.cx.series.attachPrimitive;
    let attempted=false;
    p.cx.series.attachPrimitive=layer=>{attach(layer);attempted=true;change(p);};
    const result=await p.ask('approve drawing');
    assert.ok(attempted);
    assert.equal(result.ok,false,result.text);
    assert.deepEqual(p.layers,[p.original]);
  });
}

test('a revised completed volume cannot be silently incorporated by a follow-up VWMA edit',async()=>{
  const p=await preview(true);
  p.bars.at(-2).volume=5000;
  const r=await p.ask('make it 25');
  assert.equal(r.ok,false,r.text);
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.deepEqual(p.layers,[p.original]);
});

test('a changed historical VWMA input outside the final window blocks approval',async()=>{
  const p=await preview(true);
  p.bars[40].volume=5000;
  const r=await p.ask('approve drawing');
  assert.equal(r.ok,false,r.text);
  assert.deepEqual(p.layers,[p.original]);
});

test('forming volume changes alone do not invalidate a VWMA edit',async()=>{
  const p=await preview(true);
  p.bars.at(-1).volume=5000;
  await p.ok('make it 25');
  await p.ok('approve drawing');
  assert.equal(p.layers.length,1);
  assert.notEqual(p.layers[0],p.original);
  assert.match(await p.ok('list my custom studies'),/VWMA 25 on CLOSE/);
});

test('irrelevant volume changes leave an ordinary average preview intact',async()=>{
  const p=await preview();
  p.bars.at(-2).volume=5000;
  await p.ok('make it a copy');
  await p.ok('approve drawing');
  assert.equal(p.layers.length,2);
  assert.ok(p.layers.includes(p.original));
});
