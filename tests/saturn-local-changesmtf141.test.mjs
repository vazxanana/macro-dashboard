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
  return {queue,ask:q=>queue(q).run(),calls,st,env};
}

const question='Do H4 and H1 agree? Where are support and demand and what invalidates it?';
const recheck='What changed since I asked?';
test('the refresh and repeat stay on the exact compound topics',async()=>{
 const {ask,calls,env}=fixture();
 assert.equal(M.ownsReadingChange(recheck,env),false);
 await ask(question);
 assert.equal(M.ownsReadingChange(recheck,env),true);
 assert.equal(M.ownsReadingChange('what changed since I asked and draw it?',env),false);
 calls.length=0;
 const reply=await ask(recheck);
 assert.equal(reply.ok,true);
 assert.match(reply.text,/support, demand, invalidation.*Agreement — unchanged/s);
 assert.doesNotMatch(reply.text,/supply|resistance|setup/i);
 assert.deepEqual(calls.sort(),['xau 1h','xau 4h']);
 calls.length=0;
 assert.equal(M.ownsReadingChange('repeat the comparison',env),true);
 assert.match((await ask('repeat the comparison')).text,/support, demand, invalidation.*Agreement — unchanged/s);
 assert.deepEqual(calls,[]);
});

test('rechecking after resume retains selection and reports missing history',async()=>{
 const missing=[],{ask,calls}=fixture(missing);
 await ask('check support, demand and setup across H4, H1 and M15');
 await ask('pause timeframe review');
 await ask('resume timeframe review');
 missing.push('1h');
 const reply=await ask('what changed since then?');
 assert.match(reply.text,/Setup comparison unavailable.*H1 — insufficient history now/s);
 calls.length=0;
 assert.match((await ask('repeat the comparison')).text,/Setup comparison unavailable/);
 assert.deepEqual(calls,[]);
});

test('a failed refresh retains the earlier baseline for retry',async()=>{
 const missing=[],{ask}=fixture(missing);
 await ask(question);
 missing.push('1h','4h');
 assert.equal((await ask(recheck)).ok,false);
 missing.length=0;
 assert.match((await ask(recheck)).text,/Agreement — unchanged/);
});

test('queued rechecks cannot race a new request or cross panels',async()=>{
 const {ask,queue,calls,st}=fixture();
 await ask(question);
 calls.length=0;
 const earlier=queue(recheck),later=queue('what changed in that timeframe reading?');
 assert.equal((await earlier.run()).ok,false);
 st.activeChart=2;
 assert.equal((await later.run()).ok,false);
 assert.deepEqual(calls,[]);
});

test('agreement, visit status, levels and invalidation use the same two snapshots',()=>{
 const make=(way,price,setupEvidence)=>({market:'xau',panel:1,replay:false,fmt:String,price,ref:1800000000,
  setupEvidence,reads:['4h','1h'].map((f,i)=>({f,closed:[],r:{way:i?way:1,asOf:1799990000,prot:price-5,
   levels:{support:{price:price-1},resistance:{price:price+1}},relevant:{demand:{low:99,high:102,time:1,visits:1}}}}))});
 const scope={topic:'compound',topics:[{show:'agree'},{show:'wrong'},{show:'setup'},{show:'levels',sides:['support']},{show:'zones',sides:['demand']}]};
 const before=make(-1,103,'awaiting break'),after=make(1,101,null);
 after.combined={setups:[{frame:'4h',side:'demand',lower:'1h',fresh:true,inside:true,z:{low:99,high:102},interrupted:[]}]};
 const delta=M.changesSince(before,after,scope);
 assert.match(delta,/mixed .* → aligned/);
 assert.match(delta,/awaiting break → .*break during visit/);
 assert.match(delta,/invalidation 98 → 96/);
 assert.match(delta,/nearest support 102 → 100/);
 assert.match(delta,/entered demand/);
 assert.doesNotMatch(delta,/resistance/);
});
