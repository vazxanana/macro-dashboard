import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js');
const engine=require('../assets/ms-script.js');

async function sample(t,gap=false){
  const old=globalThis.MS_SCRIPT;
  globalThis.MS_SCRIPT=engine;
  t.after(()=>{globalThis.MS_SCRIPT=old;});
  const start=1700000000;
  let now=(start+100*3600)*1000;
  const rows=Array.from({length:101},(_,i)=>({time:start+i*3600-(gap&&i<60?3600:0),open:99.5+i,high:101+i,low:99+i,close:100+i,volume:100}));
  const env={now:()=>now,chartState:()=>({market:'xau',frame:'1h',activeChart:1}),
    drawingChart:()=>({market:()=>'xau',interval:()=>'1h',raw:()=>rows,sec:()=>3600,replay:()=>true}),
    deskCan:()=>true,desk:async()=>assert.fail('read-only comparison')};
  const ask=q=>I.turn(q,env).run();
  await ask('make an indicator that marks price above 150');
  await ask('what if I changed 150 to 180?');
  return {ask,env,rows,expire:()=>{now+=121000;}};
}

test('post-signal counts exclude unfinished windows and preserve the horizon on follow-up',async t=>{
  const p=await sample(t);
  assert.equal(I.ownsComparison('what happened after shared signals?',p.env),true);
  assert.match((await p.ask('what happened after shared signals?')).text,/14 of 19 measured.*5 unfinished[\s\S]*Higher close 14.*Median change 5/);
  assert.match((await p.ask('what about two candles later?')).text,/17 of 19 measured.*2 unfinished/);
});
test('oldest-first nonoverlap selection is reversible and extreme ties select the latest mark',async t=>{
  const p=await sample(t);
  assert.match((await p.ask('what happened after lost signals over the next five bars?')).text,/30 of 30 measured/);
  assert.match((await p.ask('exclude overlapping windows')).text,/6 of 30 measured.*24 overlapping/);
  assert.match((await p.ask('include overlaps again')).text,/30 of 30 measured/);
  assert.match((await p.ask('which signal had the largest rise?')).text,/lost signal 1 [\s\S]*30 signals tied/);
  assert.match((await p.ask('what happened next?')).text,/lost signal 1 at/);
  assert.equal((await p.ask('which signal had the biggest drop?')).ok,false);
});
test('missing intervals, altered rows and expired comparisons are distinguished',async t=>{
  const p=await sample(t,true);
  assert.match((await p.ask('what happened after lost signals?')).text,/25 of 30 measured.*5 with gaps/);
  p.rows[80].close-=0.5;
  assert.equal((await p.ask('exclude overlapping signals')).ok,false);
  p.expire();
  assert.match((await p.ask('what happened after lost signals?')).text,/expired/);
});
