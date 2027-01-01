import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function compared(size=3){
  const p=historyPage();
  p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
  const close=()=>{
    const b=p.bars.at(-1);
    Object.assign(b,{open:9,low:7});
    p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
  };
  await p.ask('show a trade opportunity');
  close();close();
  await p.ask('what changed since the scan');
  await p.ask('mark all demand retests');
  await p.ask('approve drawing');
  for(let i=0;i<size;i++)close();
  await p.ask('box all new matches');
  await p.ask('approve drawing');
  assert.equal(p.layers.length,2);
  p.original=p.layers.slice();
  await p.say('compare scan drawings one and two',/0 shared/);
  return p;
}

test('mixed marks use signed ordinal labels and preserve both originals',async()=>{
  const p=await compared();
  await p.say('mark different candles 2 through 4',/Preview.*different #2 to #4/);
  await p.say('approve drawing?',/Approval is still pending/);
  assert.deepEqual(p.layers,p.original);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,3);
  const titles=[],context={fillText:t=>titles.push(t)};
  for(const name of ['save','restore','beginPath','rect','clip','arc','fill','stroke','fillRect'])context[name]=()=>{};
  p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500,height:300}})});
  assert.deepEqual(titles,['−2','+3','+4']);
  await p.ask('undo Saturn drawing');
  assert.deepEqual(p.layers,p.original);
});
test('a page is not a selected candle and changes invalidate queued approval',async()=>{
  const p=await compared(8);
  await p.say('show added candles',/Page 1 of 2/);
  await p.say('next comparison page',/Page 2 of 2/);
  await p.say('mark that comparison candle',/Inspect/);
  await p.say('mark this page',/added #7 to #8/);
  const old=tasks.planContext('approve drawing',p.env);
  await p.say('mark first added candle',/added #1/);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  await p.say('cancel preview',/markers cancelled/);
  await p.say('next comparison candle',/Candle 7 of 8/);
  await p.say('mark that comparison candle',/added #7/);
  assert.deepEqual(p.layers,p.original);
});
test('expired and revised evidence cannot add a marker even during attachment',async()=>{
  for(const mode of ['expiry','history','attach','panel']){
    const p=await compared();
    await p.say('highlight all added candles',/Preview/);
    if(mode==='expiry')p.setNow(31000);
    if(mode==='history')p.bars.at(-2).high++;
    if(mode==='panel')p.state.activeChart=2;
    if(mode==='attach')p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars.at(-2).high++;};
    await p.ask('approve drawing');
    assert.deepEqual(p.layers,p.original,mode);
  }
});
test('a rejected replacement cannot approve an earlier selection',async()=>{
  const p=await compared();
  await p.say('mark all removed candles',/removed #1 to #2/);
  const queued=tasks.planContext('approve drawing',p.env);
  await p.say('mark added candles 3 to 1',/ordered range/);
  assert.equal((await tasks.run(queued,p.env)).ok,false);
  assert.deepEqual(p.layers,p.original);
});

test('review signed marker labels with both approved selections and keep focus after a wrong sign',async()=>{
  const p=await compared();
  await p.say('mark different candles 2 to 4',/Preview/);
  await p.ask('approve drawing');
  await p.say('explain marker minus two',/Marker −2.*first drawing.*Candle 2 is included/s);
  await p.say('explain marker minus three',/label is \+3/);
  await p.say('next added marker',/Marker \+3.*second drawing.*Candle 3 is included/s);
  await p.say('next marker',/Marker \+4/);
  await p.say('previous removed marker',/Marker −2/);
  await p.say('what do the signs mean?',/second drawing only.*first only.*both/s);
  assert.equal(p.layers.length,3);
});
test('a marker subset keeps its displayed numbers when reopened after expiry',async()=>{
  const p=await compared(8);
  await p.say('mark added candles 7 to 8',/Preview/);
  await p.ask('approve drawing');
  p.setNow(121000);
  await p.say('first marker',/expired/);
  await p.say('review comparison markers on drawing three',/Overlay 3.*\+7, \+8/s);
  await p.say('explain marker one',/No such marker/);
  await p.say('first marker',/Marker \+7/);
  await p.say('next comparison candle',/Candle 8 of 8/);
  p.bars.at(-2).high++;
  await p.say('review comparison markers',/recorded candles for drawing 2 changed/);
});
test('a single approved marker sets the comparison position and group',async()=>{
  const p=await compared();
  await p.say('mark first added candle',/added #1/);
  await p.ask('approve drawing');
  await p.say('next comparison candle',/Candle 2 of 3 in the added group/);
});
test('switching drawings retires marker approval but a bad page retains it',async()=>{
  const p=await compared();
  await p.say('mark all added candles',/Preview/);
  const queued=tasks.planContext('approve drawing',p.env);
  await p.say('next comparison page',/kept your place/);
  await p.say('review the marker preview',/Approval is still pending/);
  await p.say('review scan drawing 1',/marker preview cleared/);
  assert.equal((await tasks.run(queued,p.env)).ok,false);
  assert.deepEqual(p.layers,p.original);
});
