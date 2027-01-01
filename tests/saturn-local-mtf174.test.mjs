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
test('distinguish opposition on intermediate and confirmation intervals',()=>{
 const d=read((h,m,l)=>{
  h.r.zones.supply={low:104,high:105,away:.4};
  m.r.way=-1;l.r.brokeAt=point;
 });
 assert.match(M.setupChecklist(d,'4h','impact').text,/criteria met.*no blocking gap.*finer data.*intermediate direction.*opposing zone separately/s);
 const conflict=read((h,m,l)=>{l.r.way=-1;});
 assert.match(M.setupChecklist(conflict,'4h','impact').text,/Blocks confirmation.*direction opposes H4.*break up/s);
});
test('missing and delayed data lead the review',()=>{
 const d=read((h,m,l)=>{m.r.delayed=true;l.r={short:56};});
 const result=M.setupChecklist(d,'4h','next');
 assert.match(result.text,/1\. Get 4 more closed candles for M15.*2\. Check the timestamp on H1/s);
 assert.doesNotMatch(result.text,/break up|criteria met/);
 const skew=read((h,m,l)=>{l.r={short:84};});
 assert.match(M.setupChecklist(skew,'4h','next').text,/Check the candle timestamps/);
});
test('only ask for break timing after a visit and an eligible zone',()=>{
 const d=read((h,m,l)=>{h.r.zones.demand.away=.75;l.r.brokeAt=point-900;});
 assert.match(M.setupChecklist(d,'4h','next').text,/exceeds the limit by 0.2500/);
 assert.match(M.setupChecklist(d,'4h','next',1).text,/Hypothetical.*earlier break predates contact/s);
 const absent=read((h,m,l)=>{l.closed.at(-1).low=102;});
 assert.match(M.setupChecklist(absent,'4h','next').text,/overlapping 98 to 101 before checking break timing/);
});
test('retain hypothetical threshold and chosen timeframe without refetching',async()=>{
 const {ask,calls}=fixture();
 await ask('Do H4 and H1 agree? Where are support and demand and what invalidates it?');
 calls.length=0;
 await ask('what if the proximity limit were a quarter for the H4 setup?');
 assert.match((await ask('what should I verify next?')).text,/0.5 → 0.25.*H4 → H1/s);
 assert.match((await ask('which conflicts block confirmation?')).text,/Cautions alone/);
 assert.deepEqual(calls,[]);
});
