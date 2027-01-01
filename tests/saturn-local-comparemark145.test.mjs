import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function compared(){
  const p=historyPage();
  await p.ask('show a trade oppurtunity');
  p.append=values=>{
    const b=p.bars.at(-1);
    Object.assign(b,values);
    p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
  };
  p.append({open:9,low:7});
  p.append({open:9,high:12});
  p.append({open:9,high:13,low:8});
  p.append({low:3,close:4});
  p.append({low:7,open:9});
  assert.match((await p.ask('what changed since the opportunity scan')).text,/Candle 5 of 5/);
  return p;
}
test('focus on a candle and preview its original zone',async()=>{
  const p=await compared();
  await p.ask('first demand near miss');
  assert.match((await p.ask('box that candle')).text,/Preview.*candles 2 .*Upper edge 12/s);
  assert.match((await p.ask('mark the zones on that candle')).text,/Original zones for demand/);
  assert.equal(p.layers.length,0);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
});
test('retired demand never returns in the marked selection',async()=>{
  const p=await compared();
  assert.match((await p.ask('mark all demand retests')).text,/candles 1, 3 • demand full retest only/);
  assert.match((await p.ask('box all demand retests')).text,/Skipped 1 unselected candle/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
});
test('a near miss gets its own label',async()=>{
  const p=await compared();
  assert.match((await p.ask('mark all demand near misses')).text,/candles 2 • demand near miss only/);
  await p.ask('approve drawing');
  const labels=[],context={fillText:s=>labels.push(s)};
  for(const k of ['save','restore','beginPath','closePath','clip','lineTo','moveTo','arc','rect','fillRect','fill','stroke','setLineDash'])
    context[k]=()=>{};
  p.layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500,height:300}})});
  assert.ok(labels.includes('#2 Demand near miss'));
});
test('spoken candle numbers and chart tools use the saved comparison',async()=>{
  for(const q of ['draw a fibonacci retracement from candle one to three','draw a reverse fib over candles 1 to 3',
    'draw a trend line through the highs of candles 1 to 3','body box candles 1 through 3','draw a channel across candles 1 to 3']){
    const p=await compared();
    assert.match((await p.ask(q)).text,/Preview.*candles 1, 2, 3/s,q);
    assert.equal(p.layers.length,0);
    await p.ask('approve drawing');
    assert.equal(p.layers.length,1,q);
  }
});
test('a queued drawing cannot silently follow the cursor',async()=>{
  const p=await compared();
  const queued=tasks.setupReviewTurn('mark that candle',p.env);
  await p.ask('first candle');
  assert.match((await tasks.run(queued,p.env)).text,/comparison moved on/);
  await p.ask('box that candle');
  await p.ask('next candle');
  await p.ask('approve drawing');
  assert.equal(p.layers.length,0);
});
test('chart drift before or during approval leaves no overlay',async()=>{
  for(const change of ['new','edit','hide','attach','expiry']){
    const p=await compared();
    assert.match((await p.ask('box candles 1 to 3')).text,/Preview/);
    if(change==='new')p.append({});
    if(change==='edit')p.bars.at(-4).high+=1;
    if(change==='hide')p.cx.visible=()=>false;
    if(change==='expiry')p.setNow(31000);
    if(change==='attach')p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars.at(-3).low-=1;};
    await p.ask('approve drawing');
    assert.equal(p.layers.length,0,change);
  }
});
test('an expanded sample needs a refresh and an ordered range',async()=>{
  const p=await compared();
  p.append({});
  assert.match((await p.ask('box that candle')).text,/refresh the opportunity comparison/);
  await p.ask('refresh the opportunity comparison');
  assert.match((await p.ask('box candles 6 to 2')).text,/in order/);
  assert.match((await p.ask('box candles 2 to latest')).text,/candles 2, 3, 4, 5, 6/);
});
