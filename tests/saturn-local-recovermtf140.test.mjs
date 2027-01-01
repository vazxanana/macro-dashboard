import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function fixture(missing=[]){
  let now=1800000000000;const calls=[],seconds={'1h':3600,'4h':14400,'15m':900,'30m':1800,'5m':300,'1d':86400};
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
  return {env,tick:ms=>now+=ms,queue,ask:q=>queue(q).run(),calls,st};
}

const initial='check support and demand across H4, H1 and M15';
test('keeping the known edits across a missing replacement requires no partial refresh',async()=>{
 const {ask,calls,env}=fixture();
 await ask(initial);
 calls.length=0;
 const prompt=await ask('replace H4 with M30 and change the second interval to');
 assert.match(prompt.text,/replace H1.*Keeping M30, M15/);
 assert.equal(M.ownsIntervalReply('M5',env,prompt.text),true);
 assert.equal(M.ownsIntervalReply('draw H1 supply',env,prompt.text),false);
 assert.deepEqual(calls,[]);
 const result=await ask('em five');
 assert.match(result.text,/Updated reading .*M30, M15, M5.*support.*demand/s);
 assert.deepEqual(calls.sort(),['xau 15m','xau 30m','xau 5m']);
});
test('repeat, unsupported interval and duplicate answers keep original slots',async()=>{
 const {ask,calls}=fixture();
 await ask(initial);
 calls.length=0;
 await ask('drop H1 and replace M15 with monthly');
 for(const q of ['repeat the choices','2h','H4','M5?','M5 and M30']){
   assert.match((await ask(q)).text,/replace M15.*Keeping H4/);
 }
 assert.deepEqual(calls,[]);
 assert.match((await ask('use M30')).text,/Updated reading .*H4, M30/);
});
test('only the colliding target needs clarification',async()=>{
 const {ask,calls}=fixture();
 await ask(initial);
 calls.length=0;
 assert.match((await ask('change H1 to M5 and change H4 to M5')).text,/replace H4.*Keeping M15, M5/);
 assert.deepEqual(calls,[]);
 assert.match((await ask('M30')).text,/Updated reading .*M30, M15, M5/);
});
test('multiple missing targets accept partial or complete spoken lists',async()=>{
 for(const together of [true,false]){
   const {ask,calls}=fixture();
   await ask(initial);
   calls.length=0;
   assert.match((await ask('replace the first one and change the last interval to')).text,/replace H4, M15/);
   if(!together)assert.match((await ask('M5')).text,/replace M15.*Keeping H1, M5/);
   assert.deepEqual(calls,[]);
   assert.match((await ask(together?'M5 and M30':'M30')).text,/Updated reading .*H1, M30, M5/);
 }
});
test('cancellation leaves the prior evidence and no short answer ownership',async()=>{
 const {ask,env,calls}=fixture();
 await ask(initial);
 calls.length=0;
 const p=await ask('replace H4');
 assert.match((await ask('keep original intervals')).text,/original reading/);
 assert.equal(M.ownsIntervalReply('M5',env,p.text),false);
 assert.deepEqual(calls,[]);
 assert.match((await ask('replace H1 with M5')).text,/H4, M15, M5/);
});
test('repeat does not extend expiry and queued choices require the original chart and ticket',async()=>{
 for(const reason of ['time','panel','ticket']){
   const {ask,queue,tick,st,calls}=fixture();
   await ask(initial);
   calls.length=0;
   await ask('replace H4');
   tick(119000);
   await ask('repeat the choices');
   const reply=queue('M5');
   if(reason==='time')tick(1000);
   if(reason==='panel')st.activeChart++;
   if(reason==='ticket')queue('change the first one to M30');
   assert.equal((await reply.run()).ok,false);
   assert.deepEqual(calls,[]);
 }
});
test('a different visible reply invalidates the interval prompt',async()=>{
 const {ask,env}=fixture();
 await ask(initial);
 const prompt=await ask('replace H1');
 assert.equal(M.ownsIntervalReply('M5',env,'a different response'),false);
 assert.equal(M.ownsIntervalReply('M5',env,prompt.text),false);
});
