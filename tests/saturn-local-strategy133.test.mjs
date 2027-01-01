import {test} from 'node:test';
import assert from 'node:assert/strict';
import strategy from '../assets/saturn-strategy.js';
import planner from '../assets/saturn-planner.js';

function fixture(t){
  const old=globalThis.AureumSaturnPlanner, calls=[],reads=[];
  const methods=['average','wilder','trueRange','levels','zones','swings','solve'];
  globalThis.AureumSaturnPlanner={...planner,...Object.fromEntries(methods.map(name=>[name,(...args)=>{
    calls.push([name,...args.slice(1)]);
    return planner[name](...args);
  }]))};
  t.after(()=>{globalThis.AureumSaturnPlanner=old;});
  const now=Date.UTC(2026,11,30,12),end=now/1000;
  const env={now:()=>now,candles:async(market,f)=>{
    reads.push(f);
    const sec={'1m':60,'5m':300,'15m':900,'1h':3600,'4h':14400}[f];
    return Array.from({length:150},(_,i)=>({time:end-(150-i)*sec,open:100,high:105,low:95,close:100+i%4}));
  }};
  const rule=(frame,...conditions)=>({frame,conditions,unchecked:[]});
  const input=(...rules)=>({market:'xau',asks:[],rules,cannot:[]});
  return {env,reads,rule,input,count:(name,arg)=>calls.filter(c=>c[0]===name&&(!arg||c.at(-1)===arg)).length};
}

test('shared average and oscillator calculations remain local to each sample and check',async t=>{
  const {env,rule,input,count,reads}=fixture(t);
  const price={kind:'price_ma',a:{type:'ema',n:12},op:'above'};
  const rsi={kind:'rsi',n:14,v:50,op:'above'};
  const doc=input(rule('1h',price,rsi),rule('1h',{...price,kind:'price_cross'},
    {...rsi,kind:'rsi_between',lo:40,hi:60},{kind:'macd',part:'hist',op:'above'},
    {kind:'macd',part:'signal',op:'below'}),rule('4h',price,rsi));
  const result=await strategy.check(doc,env);
  assert.ok(result.rows.every(r=>r.parts.every(p=>p.met!==null)));
  assert.deepEqual(reads,['1h','4h']);
  assert.equal(count('average',12),2);
  assert.equal(count('average',26),1);
  assert.equal(count('average',9),1);
  assert.equal(count('wilder',14),2);
  await strategy.check(doc,env);
  assert.equal(count('average',12),4);
  assert.equal(count('wilder',14),4);
});

test('retracements and zones skip unused range work while support shares its calculations',async t=>{
  const {env,rule,input,count}=fixture(t);
  const zone={kind:'zone',side:'demand'};
  await strategy.check(input(rule('1h',zone,zone,{...zone,side:'supply'},
    {kind:'fib',level:50},{kind:'fib',level:61.8})),env);
  assert.equal(count('zones'),2);
  assert.equal(count('swings'),1);
  assert.equal(count('trueRange'),0);
  await strategy.check(input(rule('1h',{kind:'sr',side:'support'},{kind:'sr',side:'resistance'})),env);
  assert.equal(count('levels'),1);
  assert.equal(count('trueRange'),1);
});

test('superseded checks stop queued reads before doing indicator work',async t=>{
  const {env,rule,input,count,reads}=fixture(t);
  const doc=input(...['1m','5m','15m','1h','4h'].map(f=>rule(f,{kind:'rsi',n:14,v:50,op:'above'})));
  let live=true;
  const pending=strategy.check(doc,env,{},()=>live);
  live=false;
  assert.match((await pending).error,/interrupted/);
  assert.equal(reads.length,3);
  assert.equal(count('wilder'),0);
});
