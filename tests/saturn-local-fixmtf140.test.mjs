import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function fixture(missing=[]){
  const now=1800000000000,calls=[],seconds={'1h':3600,'4h':14400,'15m':900,'30m':1800,'5m':300,'1d':86400};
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

const initial='check support and demand across H4, H1 and M15';
test('simultaneous named and positional corrections use the original order',async()=>{
  const {ask,calls}=fixture();
  await ask(initial);
  calls.length=0;
  const result=await ask('change the second interval to M30 and replace M15 with M5');
  assert.match(result.text,/Updated reading .*H4, M30, M5.*support.*demand/s);
  assert.deepEqual(calls.sort(),['xau 30m','xau 4h','xau 5m']);
});

test('drop and add refresh exactly the revised set',async()=>{
  const {ask,calls}=fixture();
  await ask(initial);
  calls.length=0;
  assert.match((await ask('drop H4 and add M5')).text,/H1, M15, M5.*support.*demand/s);
  assert.deepEqual(calls.sort(),['xau 15m','xau 1h','xau 5m']);
});

test('invalid edits leave every original interval in place without reading data',async()=>{
  const {ask,calls}=fixture();
  await ask(initial);
  calls.length=0;
  for(const q of ['change H4 to M5 and change the first one to M30','drop H1 and add H4',
    'change H4 to M5 and replace M15 with M5','remove H4 and remove H1 and remove M15',
    'replace H4 with M15 and replace M15 with H4','same questions on H4 and H4']){
    assert.equal((await ask(q)).ok,false,q);
  }
  assert.deepEqual(calls,[]);
  assert.match((await ask('change the last one to M30')).text,/H4, H1, M30/);
});

test('spoken replacement list keeps both topics and respects panel changes',async()=>{
  const {ask,queue,calls,st}=fixture();
  await ask(initial);
  const result=await ask('same questions on em five and aitch four');
  assert.match(result.text,/H4, M5.*support.*demand/s);
  calls.length=0;
  const pending=queue('replace H4 with H1 and M5 with M30');
  st.activeChart++;
  assert.equal((await pending.run()).ok,false);
  assert.deepEqual(calls,[]);
});

test('retry keeps the original question and avoids agreement claims on one feed',async()=>{
  const missing=['4h'],{ask,calls}=fixture(missing);
  const prior=await ask('do H4 and H1 agree and where is support?');
  assert.match(prior.text,/Agreement unavailable.*support/s);
  missing.length=0;
  calls.length=0;
  assert.match((await ask('retry missing feeds')).text,/Agreement\n.*support/s);
  assert.deepEqual(calls.sort(),['xau 1h','xau 4h']);
});
