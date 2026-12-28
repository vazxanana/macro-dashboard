import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

async function ask(p,q,match,ok=true){
  const result=await p.ask(q);
  assert.equal(result.ok,ok,q+' — '+result.text);
  if(match)assert.match(result.text,match,q+' — '+result.text);
  return result.text;
}
async function reviewed(){
  const p=historyPage();
  await ask(p,'show a trade opportunity');
  await ask(p,'review setup streak over last 20 candles');
  await ask(p,'box candles 1 and 2',/Preview/);
  assert.equal(p.layers.length,0);
  await ask(p,'approve drawing');
  await ask(p,'review box 1',/18 of 18 candles touched/);
  return p;
}
async function pinned(){
  const p=await reviewed();
  await ask(p,'pin this drawing review',/Drawing pin 1 saved/);
  return p;
}
async function pair(){
  const p=await pinned();
  await ask(p,'watch drawing pin 1 repeatedly',/0 triggers/);
  await ask(p,'show touches of box 1');
  await ask(p,'pin this drawing review',/Drawing pin 2 saved/);
  await ask(p,'watch drawing pin 2 repeatedly on bullish candles',/above its open/);
  return p;
}
function advance(p){
  const last=p.bars.at(-1);
  p.bars.push({...last,time:last.time+3600});
}
test('drawing review expires before pinning and a saved review cannot be pinned twice',async()=>{
  const p=await reviewed();
  p.setNow(91000);
  await ask(p,'pin this drawing review',/fresh/,false);
  await ask(p,'review box 1');
  await ask(p,'pin this drawing review',/saved/);
  await ask(p,'pin this drawing review',/already pinned/,false);
  await ask(p,'list drawing pins',/retained/);
  await ask(p,'forget drawing pin 1',/Removed/);
  await ask(p,'list drawing pins',/No drawing pins/);
  assert.equal(p.layers.length,1);
});
test('watch previews count completed candles through event price, body, wick and direction filters',async()=>{
  const p=await pinned();
  // The box is [9,11]. Every subsequent completed candle touches an edge.
  const closed=p.bars.slice(-19,-1);
  const conditions=[
    ['inside 9 to 11',18],['outside 9 to 11',0],['above 11',0],['below 9',0],
    ['on bullish candles',closed.filter(b=>b.close>b.open).length],
    ['on bearish candles',closed.filter(b=>b.close<b.open).length],
    ['with a body of at least 50 percent',closed.filter(b=>2*Math.abs(b.close-b.open)>=b.high-b.low).length],
    ['with a wick of at least 100 percent',closed.filter(b=>b.close===b.open).length],
    ['after two quiet bars on bullish candles',2],['two consecutive matches',1],['two matches in three candles',1]
  ];
  for(const [condition,count] of conditions){
    const text=await ask(p,'preview watching drawing pin 1 '+condition,/No watch started/);
    assert.equal(Number(text.match(/(\d+) historical trigger/)[1]),count,condition);
  }
  await ask(p,'preview watching drawing pin 1 three matches in two candles',/rolling span/,false);
  await ask(p,'watch drawing pin 1 inside 11 to 9',/ascending/,false);
  await ask(p,'list drawing pin watches',/No drawing pin watches/);
});
test('one-shot and repeated watches ignore old triggers and deduplicate polling',async()=>{
  for(const repeat of ['once','repeatedly']){
    const p=await pinned();
    await ask(p,'watch drawing pin 1 '+repeat,/0 triggers/);
    assert.equal(tasks.pollZoneWatch(p.env),'');
    advance(p);
    assert.match(tasks.pollZoneWatch(p.env),/pin 1/i);
    assert.equal(tasks.pollZoneWatch(p.env),'');
    await ask(p,'explain drawing pin alert 1',/pin 1/i);
    advance(p);
    const note=tasks.pollZoneWatch(p.env);
    if(repeat==='once')assert.equal(note,'');
    else assert.match(note,/pin 1/i);
    await ask(p,'list drawing pin watches',repeat==='once'?/finished.*1 trigger/:/active.*2 triggers/);
  }
});
test('pin creation rejects stale charts and completed candles but ignores forming price changes',async()=>{
  for(const change of [p=>{p.state.market='eurusd';},p=>{p.bars.at(-2).high++;},advance]){
    const p=await reviewed();
    change(p);
    await ask(p,'pin this drawing review',/fresh drawing review/,false);
    await ask(p,'list drawing pins',/No drawing pins/);
  }
  const p=await reviewed();
  p.bars.at(-1).high++;
  await ask(p,'pin this drawing review',/saved/);
});
test('quiet and streak watches use prior context without replaying historical notifications',async()=>{
  const p=await pinned();
  await ask(p,'watch drawing pin 1 repeatedly two consecutive matches');
  await ask(p,'show progress for drawing pin 1',/18 matching candles/);
  advance(p);
  assert.equal(tasks.pollZoneWatch(p.env),'');
  await ask(p,'pause drawing pin 1',/paused/);
  advance(p);
  await ask(p,'resume drawing pin 1',/active/);
  assert.equal(tasks.pollZoneWatch(p.env),'');
  await ask(p,'stop drawing pin 1');
  await ask(p,'watch drawing pin 1 repeatedly after two quiet bars on bullish candles');
  p.bars.at(-1).open=9;
  advance(p);
  assert.match(tasks.pollZoneWatch(p.env),/pin 1/i);
});
test('comparison reports shared and exclusive times and explains per-pin evidence',async()=>{
  const p=await pair();
  await ask(p,'compare drawing pins 1 and 2',/3 of 18 common candles/);
  await ask(p,'show unique hits',/15 had a trigger from just one watch/);
  await ask(p,'show comparison candle 1',/Match 1 of 15/);
  await ask(p,'why did pin 1 fire on that candle',/Triggered at 11/);
  await ask(p,'why did pin 2 fire on that candle',/filter|bullish|open/i);
  await ask(p,'show compared rules',/Candle closes above its open/);
  await ask(p,'show bursts over 4 candles');
  await ask(p,'compare the two halves');
  await ask(p,'show the longest run');
  await ask(p,'compare drawing pins 1 and 1',/different/,false);
});
test('pending watch edit requires explicit application and undo also requires approval',async()=>{
  const p=await pair();
  await ask(p,'compare drawing pin 2 with no filter',/Proposed/);
  await ask(p,'list drawing pin watches',/above its open/);
  await ask(p,'apply drawing pin change 2',/Updated/);
  await ask(p,'compare drawing pins 1 and 2',/18 of 18 common candles/);
  await ask(p,'undo drawing pin change 2',/Proposed/);
  assert.doesNotMatch(await ask(p,'list drawing pin watches'),/above its open/);
  await ask(p,'apply drawing pin change 2',/Updated/);
  await ask(p,'list drawing pin watches',/above its open/);
});
test('comparison cursor refuses changed evidence and expired selections',async()=>{
  const p=await pair();
  await ask(p,'compare drawing pins 1 and 2');
  advance(p);
  await ask(p,'show comparison candle 1',/evidence changed/,false);
  await ask(p,'refresh the pin comparison');
  p.setNow(91000);
  await ask(p,'show comparison candle 1',/expired/,false);
});
test('revised completed history pauses an active pin before another alert',async()=>{
  const p=await pinned();
  await ask(p,'watch drawing pin 1 repeatedly');
  p.bars.at(-3).high+=1;
  advance(p);
  assert.match(tasks.pollZoneWatch(p.env),/paused.*changed/i);
  await ask(p,'list drawing pin watches',/paused.*0 triggers/);
});
