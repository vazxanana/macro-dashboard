import test from 'node:test';
import assert from 'node:assert/strict';
import V from '../assets/saturn-voice.js';
import P from '../assets/saturn-planner.js';
import M from '../assets/saturn-mtf.js';
test('explicit retracement percentages retain decimal positions and order',()=>{
 const q='Please preview Fibonacci levels at thirty-eight point two per cent, fifty percent and sixty one point eight zero percent.';
 assert.equal(V.fix(q),'preview fib levels 38.2%, 50%, 61.80%');
 assert.equal(V.fix('change fib levels to zero point six one eight percent'),'change fib levels 0.618%');
 assert.equal(V.fix('explain the fib level at sixty one point eight percent on step two?'),'explain 61.8% on step 2');
});
test('a spoken grid goes to an unapproved chart preview',async()=>{
 const bars=Array.from({length:100},(_,i)=>{
  const open=2000+(i<50?i:100-i);
  return {time:i*3600,open,high:open+1,low:open-1,close:open};
 });
 const calls=[],env={now:()=>100*3600e3,chartState:()=>({market:'xau',frame:'1h',activeChart:1,layout:1,ready:true}),
  drawingChart:()=>({market:()=> 'xau',interval:()=> '1h',bars:()=>bars}),desk:async a=>calls.push(a)};
 const ask=q=>P.turn(V.fix(q),env).run();
 const r=await ask('draw fib at twenty five percent and sixty one point eight percent');
 assert.match(r.text,/Fib 25%.*Fib 61.8%/);
 assert.match((await ask('how did you calculate the fib level at sixty one point eight percent?')).text,/preview price/);
 assert.deepEqual(calls,[]);
});
test('spoken indicator ambiguity and unsafe fragments are never stripped from a drawing command',()=>{
 for(const q of ['draw fib at thirty eight and fifty percent','draw fib at fifty percent and fifty point zero percent',
  'draw fib at forty point twenty percent','draw fib at minus ten percent','draw fib at one hundred and one percent',
  'draw fib at fifty percent and approve','do not draw fib at fifty percent','explain fifty percent',
  'compare gold aitch for and em fifteen','compare gold h four and m fifteen then buy','analyse gold h four and h4'])
  assert.equal(V.fix(q),q);
});
test('spoken interval codes reach the multi-timeframe reader without chart actions',()=>{
 const read=M.intent(V.fix('Compare gold aitch four and em fifteen'));
 assert.deepEqual(read.frames,['4h','15m']);
 assert.equal(read.draw,false);
 assert.equal(V.fix('what changed on aitch one?'),'what changed on h1');
 assert.equal(V.fix('compare supply and demand on h four and m thirty'),'compare supply and demand on h4 and m30');
});
