import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeOandaCandles,makeOandaOpeningFeed} from '../council/obsidian-v3-oanda-open.mjs';
const edge=1795000200, opening=edge*1000+50;
const bar=(time,complete=true,open='100.00')=>({time:new Date(time*1000).toISOString().replace('.000Z','.000000000Z'),complete,volume:15,mid:{o:open,h:'103',l:'98',c:'102'}});
const candles=Array.from({length:3002},(_,i)=>bar(edge-(3002-i)*300));
function setup(mutate=()=>{}, options={}) {
  let now=(edge-300)*1000+60000;
  const calls=[];
  const feed=makeOandaOpeningFeed({clock:()=>now,readCandles:async (instrument,n)=>{
    calls.push([instrument,n]);
    const rows=n>20?[...candles.slice(0,-1),bar(edge-300,false)]:
      [...candles.slice(-19),bar(edge,false,instrument==='XAU_USD'?'100.01':'100.02')];
    const payload={instrument,granularity:'M5',candles:rows};
    mutate({payload,instrument,n,setClock:v=>{now=v}});
    return payload;
  }});
  return {feed,calls,open:()=>{now=opening},clock:()=>now,...options};
}
test('fetches only pinned OANDA midpoint M5 candles with no smoothing or redirects',async()=>{
  const seen=[];
  const read=makeOandaCandles({origin:'https://api-fxpractice.oanda.com',token:'fixture',request:async(u,o)=>{
    seen.push([u,o]);return {ok:true,json:()=>({candles:[]})};
  }});
  await read('XAU_USD',20);
  assert.equal(seen[0][0].href,'https://api-fxpractice.oanda.com/v3/instruments/XAU_USD/candles?granularity=M5&price=M&smooth=false&count=20');
  assert.equal(seen[0][1].headers.Authorization,'Bearer fixture');
  assert.equal(seen[0][1].redirect,'error');
  await assert.rejects(()=>read('EUR_USD',20));
  assert.throws(()=>makeOandaCandles({origin:'https://example.net',token:'fixture'}));
});
test('warmup and paired opening use the actual candle open, not the current close',async()=>{
  const {feed,calls,open}=setup();
  assert.equal((await feed.observe()).reason,'feed-not-primed');
  assert.equal((await feed.prime()).state,'primed');
  open();
  assert.equal((await feed.prime()).reason,'prime-outside-opening-window');
  const x=await feed.observe();
  assert.equal(x.state,'observed');
  assert.equal(x.frames.xau.open.price,100.01);
  assert.equal(x.frames.nas100.open.price,100.02);
  assert.equal(x.frames.xau.open.receivedAt,opening);
  assert.equal(x.frames.xau.closed.at(-1).time,edge-300);
  assert.equal(x.frames.xau.closed.length,3002);
  assert.deepEqual(calls.map(x=>x[1]),[3301,3301,20,20]);
  assert.equal(Object.isFrozen(x.frames.xau.closed),true);
});
test('rejects late responses, wrong instruments, gaps, revised overlap and duplicate candles',async()=>{
  for(const change of [
    ({setClock})=>setClock(edge*1000+20001),
    ({payload})=>{payload.instrument='EUR_USD'},
    ({payload})=>{payload.candles.splice(-2,1)},
    ({payload})=>{payload.candles.at(-3).volume++},
    ({payload})=>{payload.candles[3]=payload.candles[2]},
    ({payload})=>{payload.candles.at(-1).complete=true}
  ]){
    const {feed,open}=setup(x=>{if(x.n===20&&x.instrument==='NAS100_USD')change(x)});
    assert.equal((await feed.prime()).state,'primed');open();
    assert.equal((await feed.observe()).state,'blocked');
  }
});

 test('a valid prior provisional tail only allows a fresh recheck, never an old open',async()=>{
  let stale=true;
  const {feed,open}=setup(({payload,instrument,n})=>{
    if(stale&&n===20&&instrument==='NAS100_USD'){
      payload.candles.pop();
      payload.candles[payload.candles.length-1]={...payload.candles.at(-1),complete:false};
    }
  });
  assert.equal((await feed.prime()).state,'primed');open();
  assert.deepEqual(await feed.observe(),{state:'blocked',reason:'opening-not-observed'});
  stale=false;
  const fresh=await feed.observe();
  assert.equal(fresh.state,'observed');
  assert.equal(fresh.frames.nas100.open.time,edge);
 });
 test('a two-candle stale provisional tail or malformed candle still fails closed',async()=>{
  for(const malformed of [false,true]){
   const {feed,open}=setup(({payload,n})=>{
    if(n===20){payload.candles.pop();if(!malformed)payload.candles.pop();
      const x={...payload.candles.at(-1),complete:false};if(malformed)x.volume=-1;
      payload.candles[payload.candles.length-1]=x;}
   });
   assert.equal((await feed.prime()).state,'primed');open();
   assert.deepEqual(await feed.observe(),{state:'blocked',reason:'candle-feed-unverified',feedDetail:'invalid-payload'});
  }
 });
