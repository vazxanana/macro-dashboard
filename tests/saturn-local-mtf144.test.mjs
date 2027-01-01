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
const ref=1800000000;
const point=ref-3600;
function read(edit=()=>{}){
 const higher={f:'4h',r:{way:1,zones:{demand:{low:98,high:101,away:0,through:false}}}};
 const middle={f:'1h',r:{way:1,zones:{}}};
 const lower={f:'15m',r:{way:1,brokeAt:point+900,zones:{}},closed:[
   {time:point-900,low:102,high:104},{time:point,low:99,high:102},{time:point+900,low:100,high:102}
 ]};
 edit(higher,middle,lower);
 const reads=[higher,middle,lower];
 return {market:'xau',ref,fmt:String,reads,combined:M.combine(reads)};
}
const summary=edit=>M.setupChecklist(read(edit),'4h').text;
test('separates a recorded visit and break from cross-frame cautions',()=>{
 const text=summary((h,m,l)=>{
  m.r.way=-1;l.r.brokeAt=point;
  h.r.zones.supply={low:102,high:104,away:.4};
 });
 assert.match(text,/recorded criteria met/);
 assert.match(text,/contact and break share a candle.*opposing structure on H1.*opposing zone 102 to 104/);
 assert.doesNotMatch(text,/buy|sell|entry|recommend/i);
});
test('proximity alone does not supply contact or a fresh break',()=>{
 assert.match(summary((h,m,l)=>l.closed.at(-1).low=102),/last closed M15 range did not touch/);
 assert.match(summary((h,m,l)=>l.r.brokeAt=point-900),/predates this visit/);
 assert.match(summary((h,m,l)=>l.r.way=-1),/no matching M15 break up/);
 assert.match(summary(h=>h.r.zones.demand.away=.75),/0.750 average ranges exceeds the 0.5/);
});
test('incomplete coverage and delayed intervals withhold confirmation',()=>{
 for(const edit of [(h,m)=>m.r={short:18},(h,m)=>m.r.delayed=true,(h,m,l)=>l.r={short:0}]){
  const text=summary(edit);
  assert.match(text,/confirmation incomplete/);
  assert.doesNotMatch(text,/criteria met/);
 }
 assert.match(summary((h,m,l)=>l.r={short:0}),/no substitute used/);
});
test('protected levels, absent supply and unusable zones are distinct',()=>{
 assert.match(summary(h=>Object.assign(h.r,{crossed:true,prot:99})),/protected level 99 challenged/);
 assert.match(summary(h=>h.r.way=-1),/no matching supply zone/);
 assert.match(summary(h=>h.r.zones.demand.through=true),/passed through/);
 assert.match(summary(h=>h.r.zones.demand.away=Infinity),/distance unavailable/);
});
test('questions share one stored reading and reject unrelated instructions',async()=>{
 const {env,ask,calls}=fixture();
 await ask('Do H4 and H1 agree? Where are support and demand and what invalidates it?');
 calls.length=0;
 const q='what is still missing for the H4 setup?';
 assert.equal(M.ownsReadingChange(q,env),true);
 assert.match((await ask(q)).text,/H4 → H1.*Missing — no confirmed direction/s);
 assert.match((await ask('which checks passed?')).text,/Present —/);
 assert.match((await ask('what are the cautions?')).text,/Cautions —/);
 assert.equal((await ask('show H1 setup criteria')).ok,false);
 for(const other of ['show setup checks then buy','what is missing for the H4 setup and draw it','show H4 setup criteria on M15'])
  assert.equal(M.ownsReadingChange(other,env),false);
 assert.deepEqual(calls,[]);
});
test('queued checklist cannot read through a ticket or chart change',async()=>{
 const {env,ask,queue,st}=fixture();
 await ask('Do H4 and H1 agree? Where are support and demand and what invalidates it?');
 const a=queue('show setup criteria'),b=queue('show setup criteria');
 assert.equal((await a.run()).ok,false);
 st.activeChart=2;
 assert.equal((await b.run()).ok,false);
 env.now=()=>1800001800000;
 assert.equal(M.ownsReadingChange('show setup criteria',env),false);
});
