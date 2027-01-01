import test from 'node:test';
import assert from 'node:assert/strict';
import S from '../assets/saturn-strategy.js';

async function setup(){
  let now=Date.UTC(2026,1,11,15,30),memory={},reads=0,close=2005;
  const api=async b=>b.action==='companionList'?{files:[{id:'a',name:'plan.md',indexed:true}]}:
    {id:'a',text:'Gold.\n- Buy when the 1h close is above the previous candle high.\n- Buy when the 4h close is above the previous candle high.'};
  const env={now:()=>now,load:()=>structuredClone(memory),save:m=>{memory=structuredClone(m);},
    chartState:()=>({market:'xau',frame:'1h',ready:true,activeChart:1}),
    candles:async(k,f)=>{
      reads++;
      if(f==='4h'||close==null)return [];
      const end=Math.floor(now/3600000)*3600;
      return Array.from({length:50},(_,i)=>({time:end-(50-i)*3600,open:2000,low:1990,
        high:i===49?2020:2010,close:i===49?close:2005}));
    },desk:()=>assert.fail('unexpected desk operation')};
  const ask=q=>S.turn(q,env,api)?.run();
  await ask('read my strategy');
  assert.ok((await ask('approve the rules')).ok);
  assert.ok((await ask('check my strategy')).ok);
  return {ask,reads:()=>reads,tick:ms=>now+=ms,again:value=>{now+=30000;close=value;return ask('check again');}};
}

test('condition changes distinguish revised readings from new candles',async()=>{
  const p=await setup();
  assert.equal((await p.ask('which conditions changed?')).ok,false);
  await p.again(2015);
  const reads=p.reads();
  const reply=await p.ask('which conditions recovered in rule one since the last check?');
  assert.match(reply.text,/failed → passed.*2005.*2015.*Same candle time/s);
  assert.doesNotMatch(reply.text,/Rule 2/);
  const detail=await p.ask('compare condition one of rule one');
  assert.match(detail.view.rows[0].quote,/1h close/);
  assert.deepEqual(detail.view.actions,[]);
  assert.equal(p.reads(),reads);
  p.tick(270000);
  assert.equal((await p.ask('which conditions changed?')).ok,false);
});

test('lost and restored data never count as a failure or recovery',async()=>{
  const p=await setup();
  await p.again(null);
  assert.match((await p.ask('which conditions lost evidence?')).text,/failed → unknown/);
  assert.match((await p.ask('which conditions are still unknown?')).text,/Rule 2, condition 1/);
  await p.again(2015);
  assert.match((await p.ask('which conditions regained evidence?')).text,/unknown → passed/);
  assert.match((await p.ask('which conditions started passing?')).text,/No matching/);
});

test('comparing a selected issue preserves navigation',async()=>{
  const p=await setup();
  await p.again(2015);
  await p.again(2005);
  await p.ask('what should I recheck first?');
  await p.ask('explain the first issue');
  assert.match((await p.ask('what changed for this issue?')).text,/Rule 2, condition 1.*unknown → unknown/s);
  await p.ask('next issue');
  assert.match((await p.ask('compare that condition')).text,/Rule 1, condition 1.*passed → failed/s);
  assert.equal((await p.ask('compare condition two of rule one')).ok,false);
});
