import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function marked(){
  const p=historyPage();
  p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
  p.close=(data={})=>{
    const b=p.bars.at(-1);
    Object.assign(b,{open:9,low:7,...data});
    p.bars.push({time:b.time+3600,open:10,high:11,low:9,close:10});
  };
  await p.ask('show a trade opportunity');
  p.close();p.close();
  await p.ask('what changed since the scan');
  await p.ask('mark all demand retests');
  await p.ask('approve drawing');
  p.close();p.close();p.close();
  await p.ask('box all new matches');
  await p.ask('approve drawing');
  await p.ask('compare scan drawings one and two');
  await p.ask('mark all added candles');
  await p.ask('approve drawing');
  assert.equal(p.layers.length,3);
  return p;
}
async function move(){
  const p=await marked();
  p.close({low:9,high:14,close:12});
  p.close({low:6,high:13,close:10});
  p.close({low:8,high:11,close:9});
  await p.say('what happened after marker plus three over five candles?',/3 of 5/);
  return p;
}
test('a move preview stays frozen through later closes and requires explicit approval',async()=>{
  const p=await move();
  p.close({high:50});
  await p.say('box that move',/Preview.*candles 1 to 3.*Later candles excluded/s);
  await p.say('approve drawing?',/Approval is still pending/);
  assert.equal(p.layers.length,3);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,4);
});
test('later preview supersedes queued approvals and cancel preserves markers',async()=>{
  const p=await move();
  await p.say('draw a channel across that move',/Preview/);
  const queued=tasks.planContext('approve drawing',p.env);
  await p.say('draw a fib over that move',/Preview/);
  assert.equal((await tasks.run(queued,p.env)).ok,false);
  await p.say('cancel preview',/Move preview cancelled/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,3);
});
test('event boxes and ranges use positions after the marker',async()=>{
  const p=await move();
  for(const [phrase,n] of [['first break',1],['first return',2],['first retest',1],['highest candle',1],['lowest candle',2]]){
    await p.say('box the '+phrase,new RegExp('candle '+n+' after'));
  }
  await p.say('body box candles one to two after the marker',/candles 1 to 2/);
  await p.say('box candles two to four after the marker',/Choose candles in order/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,3);
});
test('price edits before approval or during attachment invalidate the move',async()=>{
  for(const during of [false,true]){
    const p=await move();
    await p.say('connect the highs of that move',/Preview/);
    if(during)p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars.at(-2).high++;};
    else p.bars.at(-2).high++;
    assert.equal((await p.ask('approve drawing')).ok,false);
    assert.equal(p.layers.length,3);
  }
});
test('spoken corrections preserve the range and invalidate approvals for the old style',async()=>{
  const p=await move();
  await p.say('box that move',/Preview/);
  await p.say('keep the last two candles',/candles 2 to 3/);
  const old=tasks.planContext('approve drawing',p.env);
  await p.say('no, use the lows instead',/candles 2 to 3/);
  await p.say('what changed in this preview?',/box on candles 2 to 3.*low line on candles 2 to 3/);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,4);
});
test('hypothetical preview edits leave the existing approval intact',async()=>{
  const p=await move();
  await p.ask('box that move');
  const old=tasks.planContext('approve drawing',p.env);
  await p.say('use the lows instead?',/preview is unchanged/);
  await p.say('shift it right by two bars?',/Choose candles/);
  assert.equal((await tasks.run(old,p.env)).ok,true);
  assert.equal(p.layers.length,4);
});
test('undo and redo move bounds and discard an abandoned branch',async()=>{
  const p=await move();
  await p.ask('box that move');
  await p.say('end at candle two',/candles 1 to 2/);
  await p.say('slide it right one candle',/candles 2 to 3/);
  await p.say('undo preview edit',/candles 1 to 2/);
  await p.say('redo preview edit',/candles 2 to 3/);
  await p.ask('undo preview edit');
  await p.say('start at candle two',/candle 2 after/);
  await p.say('redo preview edit',/No preview edit/);
  await p.say('use the whole move',/candles 1 to 3/);
  assert.equal(p.layers.length,3);
});
test('stale and superseded edits cannot replace a newer selection',async()=>{
  const p=await move();
  await p.ask('box that move');
  const edit=tasks.planContext('use a channel',p.env);
  await p.ask('keep the first two candles');
  assert.equal((await tasks.run(edit,p.env)).ok,false);
  p.setNow(31000);
  await p.say('undo preview edit',/expired/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,3);
});
