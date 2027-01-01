import {test} from 'node:test';
import assert from 'node:assert/strict';
import strategy from '../assets/saturn-strategy.js';

const now=Date.UTC(2026,11,30,12);
const bar={time:now/1000-3600,open:10,close:11,high:12,low:9};
const doc=(...frames)=>({market:'xau',asks:[],cannot:[],rules:frames.map((frame,i)=>({
  id:i+1,frame,unchecked:[],conditions:[{kind:'colour',dir:'bullish'}]
}))});

test('one deadline keeps completed frames, skips unstarted reads and discards late results',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const started=[],resolves=[];
  const env={now:()=>now,candles:(_,f)=>{
    started.push(f);
    return f==='1h'?[bar]:new Promise(resolve=>resolves.push(resolve));
  }};
  const s=doc('1h','5m','15m','4h','1d','5m');
  s.rules[1].conditions.push({kind:'window',zone:'utc',from:0,to:780});
  const checking=strategy.check(s,env);
  await new Promise(resolve=>setImmediate(resolve));
  t.mock.timers.tick(8000);
  const {rows}=await checking;
  assert.deepEqual(started,['1h','5m','15m','4h']);
  assert.equal(rows[0].status,'met');
  assert.equal(rows[1].parts[1].met,true);
  assert.match(rows[4].parts[0].why,/before this timeframe/);
  for(const resolve of resolves)resolve([bar]);
  await new Promise(resolve=>setImmediate(resolve));
  for(const i of [1,2,3,5]){
    assert.equal(rows[i].status,'unknown');
    assert.match(rows[i].parts[0].why,/timed out/);
  }
});

test('a missing adapter is distinct from a failed or empty feed',async()=>{
  for(const [candles,reason] of [[undefined,/no candle feed/],[()=>{throw Error();},/request failed/],[()=>[],/no candles returned/]]){
    const {rows}=await strategy.check(doc('1h'),{now:()=>now,candles});
    assert.equal(rows[0].status,'unknown');
    assert.match(rows[0].parts[0].why,reason);
  }
});

test('warmup answers share a timeframe and use the largest shortfall without new reads',async()=>{
  const text='Gold, 1h.\n- Buy when the close is above the previous candle high.\n- Buy when the close is above EMA 20.';
  const api=async b=>b.action==='companionList'?{files:[{id:'f',name:'plan.md',indexed:true}]}:{id:'f',text};
  let saved={},reads=0;
  const env={now:()=>now,load:()=>structuredClone(saved),save:x=>{saved=structuredClone(x);},
    chartState:()=>({market:'xau',frame:'1h',ready:true}),candles:()=>{reads++;return [bar];}};
  const say=q=>strategy.turn(q,env,api)?.run();
  await say('read my strategy');
  await say('approve the rules');
  assert.match((await say('check my strategy')).text,/which timeframes need more data/);
  for(const q of ['how many more candles do we need?', 'which timeframes need more data?']){
    const reply=await say(q);
    assert.match(reply.text,/1h \(rules 1, 2\) — warmup needs 19 more closed candles/);
    assert.equal(reads,1);
  }
  env.candles=()=>[];
  await say('check again');
  assert.match((await say('show the warmup gaps')).text,/no candles returned/);
  strategy.release(env);
  assert.equal(strategy.hasFollowup('how many more candles do we need?',env),false);
});
