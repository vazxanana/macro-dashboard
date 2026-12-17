import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ST from '../assets/cp-strategy.js';
import broker from '../api/ctrader-link.js';
import draft from '../api/_tester-draft.js';
const html=readFileSync(new URL('../tester.html',import.meta.url),'utf8');
function extract(name){
  const start=html.indexOf('  function '+name+'(');
  assert.ok(start>=0);
  const end=html.indexOf('\n  }\n',start);
  return new Function('ST','day',html.slice(start,end+4)+'\nreturn '+name)(ST,String);
}
test('only finished higher timeframe bars inform crossover studies',()=>{
  const study=extract('study'),B=Array.from({length:500},(_,i)=>({time:1704067200+i*60,open:100,high:105,low:95,close:100+Math.sin(i/20)*4}));
  const src=html.match(/<textarea id="plotSource"[^>]*>([\s\S]*?)<\/textarea>/)[1];
  const {signals}=study(src,B,60,300);
  assert.equal(signals.filter(Boolean).length,6);
  assert.ok(signals.every((x,i)=>!x||i%5===4));
  assert.deepEqual(study(src,B.slice(0,269),60,300).signals,signals.slice(0,269));
  assert.throws(()=>study(src+'\nalert(1)',B,60,300));
  assert.throws(()=>study(src,B,300,60));
  assert.equal(ST.run(B,{rule:'signals',p:{}},signals).trades.length,6);
});
test('an interim equity breach survives a profitable close',()=>{
  const floating=extract('floating');
  const r={spec:{startBal:10000,riskPct:1,swapLong:0},trades:[{dir:1,i:0,j:1,t0:1704067200,t1:1704067260,entry:100,stop:90,costR:0,finR:0,money:120,why:'time'}],bars:[{time:1704067200,close:94},{time:1704067260,close:112}]};
  const cfg={zone:'UTC',target:10,daily:0.5,overall:10,days:1};
  assert.equal(floating(r,cfg).status,'Daily equity limit reached');
  assert.equal(ST.challenge(r,cfg).status,'Target pending');
  r.trades[0].partial=true;
  assert.throws(()=>floating(r,cfg));
});
test('pair time-ordered quotes without future prices',()=>{
  assert.equal(broker.pairTicks([[2,2,101000],[1,1,100000],[3,1,100500]],2),'time_ms,bid,ask\n2,1,1.01\n3,1.005,1.01');
  assert.throws(()=>broker.pairTicks([[1,1,102000],[2,2,101000]],1));
});
test('tester key uses only OpenAI and respects the global stop',async()=>{
  const e={TESTER_OPENAI_KEY:'test-only',TESTER_OPENAI_MODEL:'test-model',ACADEMY_LLM_URL:'https://other.invalid',ACADEMY_LLM_HEADERS:'{"secret":"never"}'};
  assert.equal(draft.enabled({...e,ACADEMY_LLM_STOP:'1'}),false);
  assert.equal(draft.enabled({...e,TESTER_OPENAI_MODEL:''}),false);
  let local;
  await draft.draft('test',e,{status(){return this},json(){}},{draftStore:{},complete:async(_,o)=>{local=o.env;return {available:false}}});
  assert.equal(local.ACADEMY_LLM_URL,'https://api.openai.com/v1/chat/completions');
  assert.equal(local.ACADEMY_LLM_MODEL,e.TESTER_OPENAI_MODEL);
  assert.equal(local.ACADEMY_LLM_HEADERS,undefined);
  assert.equal(local.ACADEMY_LLM_MONTHLY_USD,'1');
});

import pine from '../assets/ms-script.js';
test('Pine strategy, standalone indicator and unsupported data',()=>{
  const run=extract('pineBacktest');
  const bars=Array.from({length:500},(_,i)=>({time:1704067200+i*60,open:100+Math.sin((i-1)/20)*4,high:105,low:95,close:100+Math.sin(i/20)*4}));
  const {result}=run(pine.STRATEGY_EXAMPLE.pine,bars,{},pine);
  assert.equal(result.trades.length,8);
  assert.ok(result.trades.every(t=>Number.isFinite(t.money)&&Number.isFinite(t.costR)&&t.i<=t.j));
  const indicator=run('indicator("RSI")\nplot(ta.rsi(close,14))',bars,{},pine);
  assert.equal(indicator.result,undefined);
  assert.equal(indicator.data.plots[0].v.length,500);
  assert.throws(()=>run('plot(request.security("ABC","D",close))',bars,{},pine));
  assert.throws(()=>run('plot(volume)',bars,{},pine));
});
