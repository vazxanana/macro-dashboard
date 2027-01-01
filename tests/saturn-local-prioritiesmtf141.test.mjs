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
function sample(directions){
 const ref=1800000000;
 return {market:'xau',panel:1,replay:false,fmt:String,ref,
   reads:['4h','1h','15m'].map((f,i)=>({f,r:{way:directions[i],asOf:ref-18000,
    brokeAt:ref-28800,broke:100,prot:directions[i]>0?95:105}}))};
}
const delta=(a,b,mode='review',frames)=>M.changesSince(a,b,{topic:'priority',mode,frames});
test('a reversal can create, resolve and preserve different pair conflicts',()=>{
 const old=sample([1,1,-1]),now=sample([1,-1,-1]);
 const result=delta(old,now);
 assert.match(result,/New conflict — H4 \/ H1/);
 assert.match(result,/Still opposed — H4 \/ M15/);
 assert.match(result,/Back in agreement — H1 \/ M15/);
 assert.match(result,/H1 — up → down, close below 100.*protected level 105/);
 assert.doesNotMatch(delta(old,now,'new'),/M15/);
 assert.doesNotMatch(delta(old,now,'persistent'),/H1/);
 assert.doesNotMatch(delta(old,now,'resolved'),/H4/);
 assert.doesNotMatch(delta(old,now,'one',['1h']),/Still opposed/);
});
test('a lost direction or delayed timeframe cannot count as a resolution',()=>{
 const old=sample([1,1,-1]),now=sample([1,-1,0]);
 now.reads[0].r.delayed=true;
 const report=delta(old,now);
 assert.match(report,/check excluded intervals/);
 assert.match(report,/no confirmed direction now/);
 assert.match(report,/Agreement is unknown/);
 assert.doesNotMatch(report,/Back in agreement|New conflict/);
});
test('revised and missing anchors are disclosed, even with directional readings',()=>{
 const old=sample([1,-1,1]),now=sample([1,1,1]);
 old.reads[0].last={time:123,open:1,close:1,high:1,low:1};
 old.reads[1].last=old.reads[0].last;
 now.reads[0].closed=[{...old.reads[0].last,high:2}];
 now.reads[1].closed=[];
 assert.match(delta(old,now,'excluded'),/candle revised.*candle missing/);
});
test('a challenged level alone never becomes a reversal',()=>{
 const old=sample([1,1,1]),now=sample([1,1,1]);
 now.reads[2].r.crossed=true;
 const reply=delta(old,now);
 assert.match(reply,/challenged levels on M15/);
 assert.match(reply,/still up.*crossed by the shared reference close/);
 assert.doesNotMatch(reply,/New conflict/);
});
test('read-only follow-ups own the last compound comparison and preserve its topics',async()=>{
 const {ask,calls,env}=fixture();
 await ask(question);
 assert.equal(M.ownsReadingChange('which timeframes disagree?',env),false);
 await ask(recheck);
 calls.length=0;
 for(const q of ['what should I review first?', 'which timeframes disagree and why?', 'why H4?', 'which conflicts are new?', 'which pairs still disagree?', 'which conflicts were resolved?', 'show excluded intervals']){
   assert.equal(M.ownsReadingChange(q,env),true,q);
   assert.match((await ask(q)).text,/From the same comparison/);
 }
 assert.equal(M.ownsReadingChange('which timeframes disagree and draw them?',env),false);
 assert.equal((await ask('why M15?')).ok,false);
 assert.match((await ask('repeat the comparison')).text,/support, demand, invalidation/);
 assert.deepEqual(calls,[]);
});
test('a replaced request, switched panel, or expired question cannot report old conflicts',async()=>{
 const {ask,queue,calls,st,env}=fixture();
 await ask(question);
 await ask(recheck);
 calls.length=0;
 const a=queue('show new conflicts'),b=queue('show persistent conflicts');
 assert.equal((await a.run()).ok,false);
 st.activeChart=2;
 assert.equal((await b.run()).ok,false);
 st.activeChart=1;
 const c=queue('which timeframes disagree?');
 env.now=()=>1800001800000;
 assert.equal((await c.run()).ok,false);
 assert.equal(M.ownsReadingChange('which timeframes disagree?',env),false);
 assert.deepEqual(calls,[]);
});
