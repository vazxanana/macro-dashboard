import {test} from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

async function fixture(){
  let panel=1,now=1800000000000;
  const calls=[],seconds={'1d':86400,'4h':14400,'1h':3600,'30m':1800,'15m':900,'5m':300};
  const bars=(market,f)=>{
    calls.push(market+' '+f);
    const n=seconds[f];
    return Array.from({length:100},(_,i)=>({time:Math.floor(now/1000/n)*n-(100-i)*n,open:100,low:95,high:105,close:101}));
  };
  const env={now:()=>now,chartState:()=>({activeChart:panel,ready:true}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',fmt:String,bars:()=>bars('xau','1h')}),
    candles:bars,engine:()=>({last:null})};
  const ask=q=>M.turn(q,env).run();
  assert.ok((await ask('analyse gold')).ok);
  calls.length=0;
  return {ask,env,calls,advance:n=>now+=n,move:()=>panel++};
}
test('preserve the invalidation question across a market correction',async()=>{
  const {ask,calls}=await fixture();
  await ask('what would invalidate it?');
  calls.length=0;
  const answer=await ask('Actually, I meant silver, not gold');
  assert.match(answer.text,/XAG on Daily, H4, H1, M15.*Only a candle close/s);
  assert.deepEqual(calls.sort(),['xag 15m','xag 1d','xag 1h','xag 4h']);
});
test('revise market and intervals together, without changing the chart',async()=>{
  const {ask,calls}=await fixture();
  assert.match((await ask('same reading for silver on fifteen minutes and four hours')).text,/XAG on H4, M15/);
  assert.deepEqual(calls.sort(),['xag 15m','xag 4h']);
  calls.length=0;
  assert.equal((await ask('replace gold with silver')).ok,false);
  assert.deepEqual(calls,[]);
});
test('ordinal corrections use the displayed interval order and preserve the other intervals',async()=>{
  const {ask,calls}=await fixture();
  assert.match((await ask('i meant m30')).text,/2\. H4/);
  assert.equal((await ask('the second one?')).ok,false);
  assert.deepEqual(calls,[]);
  assert.match((await ask('the second one')).text,/Daily, H1, M30, M15/);
  assert.ok(!calls.includes('xau 4h'));
});
test('a spoken choice can replace the shortest interval even after an invalid answer',async()=>{
  const {ask}=await fixture();
  await ask('use M5 instead');
  await ask('weekly');
  assert.match((await ask('the shortest interval')).text,/Daily, H4, H1, M5/);
});
test('repeating options never extends the reply window',async()=>{
  const {ask,advance,calls}=await fixture();
  await ask('i meant m30');
  advance(119000);
  await ask('what are my options?');
  advance(1000);
  assert.match((await ask('H4')).text,/expired/);
  assert.deepEqual(calls,[]);
});
test('superseded choices and panel switches prevent queued data requests',async()=>{
  const {ask,env,calls,move}=await fixture();
  await ask('i meant m30');
  const stale=M.turn('H4',env);
  await ask('i meant m5');
  assert.equal((await stale.run()).ok,false);
  move();
  assert.equal((await ask('the first one')).ok,false);
  assert.deepEqual(calls,[]);
});
