import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function fixture(missing=[]){
  const now=1800000000000,calls=[],seconds={'1h':3600,'4h':14400,'15m':900};
  const st={activeChart:1,market:'xau',frame:'1h',ready:true};
  function bars(k,f){
    calls.push(k+' '+f);
    if(missing.includes(f))return [];
    const n=seconds[f];
    return Array.from({length:100},(_,i)=>({time:Math.floor(now/1000/n)*n-(100-i)*n,open:100,low:95,high:105,close:101}));
  }
  const env={now:()=>now,chartState:()=>({...st}),drawingChart:()=>({market:()=>st.market,interval:()=>st.frame,
    fmt:String,bars:()=>bars(st.market,st.frame),replay:()=>false}),candles:bars,engine:()=>({last:null}),
    desk:()=>assert.fail('unexpected write')};
  const queue=q=>M.turn(q,env);
  return {queue,ask:q=>queue(q).run(),calls,st};
}

test('one read per interval for levels, zones, agreement and invalidation',async()=>{
  const {ask,calls}=fixture();
  const result=await ask('Do H4 and H1 agree? Where are support and demand and what invalidates it?');
  assert.ok(result.ok);
  assert.match(result.text,/Agreement\n.*support.*demand.*Invalidation\n/s);
  assert.doesNotMatch(result.text,/supply|resistance|preview/i);
  assert.deepEqual(calls.sort(),['xau 1h','xau 4h']);
  calls.length=0;
  await ask('pause timeframe review');
  const resumed=await ask('resume timeframe review');
  assert.match(resumed.text,/Nothing refreshed.*Agreement.*support.*demand.*Invalidation/s);
  assert.deepEqual(calls,[]);
});

test('compound follow-ups keep the last intervals and reject a changed panel',async()=>{
  const {ask,queue,calls,st}=fixture();
  await ask('compare resistance and supply on H4 and H1');
  calls.length=0;
  assert.match((await ask('and support and demand?')).text,/support.*demand/s);
  assert.deepEqual(calls.sort(),['xau 1h','xau 4h']);
  calls.length=0;
  const pending=queue('and resistance and supply?');
  st.activeChart=2;
  assert.equal((await pending.run()).ok,false);
  assert.deepEqual(calls,[]);
});

test('missing middle interval is disclosed once and prevents a setup',async()=>{
  const {ask}=fixture(['1h']);
  const {text}=await ask('check support, demand and setup across H4, H1 and M15');
  assert.equal(text.match(/H1 excluded/g)?.length,1);
  assert.match(text,/H4 support.*M15 support.*Setup unavailable/s);
});

test('drawing, unrelated requests, and separate interval scopes stay outside the shared reading',()=>{
  for(const q of ['draw support and demand on H4 and H1','mark H4 support and H1 supply',
    'check support and demand and add RSI on H4 and H1','compare H4 support and H1 demand']){
    assert.equal(fixture().queue(q),null,q);
  }
});
