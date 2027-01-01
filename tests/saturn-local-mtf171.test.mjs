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
test('changing distance alone can expose a matching visit and a new opposing zone caution',()=>{
 const d=read(h=>{
  h.r.zones.demand.away=.75;
  h.r.zones.supply={low:102,high:105,away:.7};
 });
 const before=M.setupChecklist(d,'4h').text;
 const trial=M.setupChecklist(d,'4h','all',.75);
 assert.match(trial.text,/hypothetical criteria met.*newly within.*Would meet the checks.*adds an opposing-zone caution/s);
 assert.equal(M.setupChecklist(d,'4h').text,before);
 assert.equal(d.combined.setups.length,0);
});
test('tightening distance can lose confirmation or drop only a caution',()=>{
 const d=read(h=>{
  h.r.zones.demand.away=.2;
  h.r.zones.supply={low:102,high:105,away:.4};
 });
 assert.match(M.setupChecklist(d,'4h','all',0).text,/now outside.*Would lose confirmation/s);
 assert.match(M.setupChecklist(d,'4h','cautions',.2).text,/still within.*Overall result unchanged.*previous opposing-zone caution/s);
 assert.equal(M.setupChecklist(d,'4h','all',NaN).ok,false);
});
test('a wider limit cannot fill history gaps or repair break timing',()=>{
 for(const edit of [(h,m,l)=>l.r.brokeAt=point-900,(h,m)=>m.r.delayed=true,(h,m,l)=>l.r={short:12}]){
  const d=read((h,m,l)=>{h.r.zones.demand.away=.75;edit(h,m,l);});
  assert.match(M.setupChecklist(d,'4h','all',1).text,/confirmation incomplete.*newly within.*Overall result unchanged/s);
 }
});
test('keep what-if scope through short followups and return to recorded criteria',async()=>{
 const {ask,calls,env}=fixture();
 await ask('Do H4 and H1 agree? Where are support and demand and what invalidates it?');
 calls.length=0;
 assert.match((await ask('what if the proximity limit were a quarter for the H4 setup?')).text,/0.5 → 0.25/);
 assert.match((await ask('what about 0.8 instead?')).text,/0.5 → 0.8/);
 assert.equal((await ask('try 11')).ok,false);
 assert.match((await ask('what passed?')).text,/0.5 → 0.8.*Present/s);
 assert.match((await ask('show recorded checks')).text,/Recorded XAU/);
 assert.equal(M.ownsReadingChange('try 0.9',env),false);
 assert.equal(M.ownsReadingChange('preview proximity at 1 and buy',env),false);
 assert.deepEqual(calls,[]);
});
