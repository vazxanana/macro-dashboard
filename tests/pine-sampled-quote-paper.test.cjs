'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {create}=require('../assets/cp-pine-paper.js');
const {simulate}=require('../assets/cp-pine-paper-worker.js');
const engine=require('../assets/ms-script.js');
const t=1700000040;
const pine=`//@version=6
strategy("Quote paper",calc_on_every_tick=true)
varip int sample=0
if barstate.isnew
    sample:=0
sample+=1
if barstate.ishistory
    strategy.entry("Never",strategy.long)
if barstate.isrealtime and sample==1
    strategy.entry("Paper",strategy.long)
if barstate.isrealtime and sample==3
    strategy.close("Paper")`;
const turn=()=>new Promise(r=>setImmediate(r));
function fixture(){
  const connection={}, requests=[], status=[], stops=[];
  let now=t*1000;
  const h={src:'OANDA',inst:'NAS100_USD',bars:Array.from({length:8},(_,i)=>({time:t+(i-8)*60,open:9,high:9,low:9,close:9,volume:999}))};
  const c=create({connection,code:pine,sec:60,pointValue:1,now:()=>now,load:()=>h,send:m=>requests.push(m),update:x=>status.push(x),terminate:()=>stops.push(true)});
  const emit=(seq,at,mid,extra={})=>{now=at*1000;c.receive(connection,{seq,t:at,b:mid-.1,a:mid+.1,ok:true,instrument:h.inst,snapshot:seq===1,...extra});};
  return {c,emit,requests,status,stops,h,setNow:at=>{now=at*1000;}};
}
test('no snapshot, REST extrema or dropped observations enter the worker paper tape',async()=>{
 const {c,emit,requests,status,stops}=fixture();
 emit(1,t-3,500);emit(2,t-2,600);assert.equal(requests.length,0);
 emit(3,t,10);await turn();assert.equal(requests.length,1);
 emit(4,t+1,12);emit(5,t+2,13);emit(6,t+3,14);assert.equal(requests.length,1,'one worker request at a time');
 c.reply({id:123,result:{}});assert.equal(requests.length,1,'stale reply ignored');
 c.reply({id:requests[0].id,result:simulate(requests[0],engine)});
 assert.equal(requests.length,2);
 const second=requests[1];assert.deepEqual(second.updates.map(a=>a.map(x=>x.close)),[[10,12,13,14]]);
 assert.equal(second.bars.at(-1).high,14);assert.equal(second.bars[0].volume,0);
 const result=simulate(second,engine);assert.deepEqual(result.trades.map(({id,entry,exit,pnl})=>[id,entry,exit,pnl]),[['Paper',12,14,2]]);
 c.reply({id:second.id,result});assert.equal(status.at(-1).phase,'running');
 emit(8,t+4,15);assert.equal(stops.length,1);assert.equal(status.at(-1).phase,'paused');
 emit(9,t+5,16);assert.equal(requests.length,2);
});
test('gaps, stale or non-tradeable quotes and incorrect history pause; impossible requests fail',async()=>{
 const a=fixture();a.emit(1,t-4,10);a.emit(2,t-3,10,{ok:false});assert.equal(a.stops.length,1);
 const b=fixture();b.emit(9,t-4,10);b.setNow(t+12);b.c.inspect();assert.equal(b.stops.length,1);
 const d=fixture();d.h.bars.pop();d.emit(1,t-4,10);d.emit(2,t-3,10);d.emit(3,t,11);await turn();
 assert.equal(d.stops.length,1);assert.match(d.status.at(-1).message,/warm-up/);
 assert.throws(()=>simulate({id:1,sec:60,code:pine,bars:[],updates:[]},engine),/Invalid bounded/);
});
test('at rollover the last real sample is confirmed and a new observed bar begins',async()=>{
 const {c,emit,requests,h}=fixture();
 h.bars.forEach((b,i)=>{b.time=t+(i-8)*60;});
 emit(1,t-3,10);emit(2,t-2,10);emit(3,t,10);await turn();
 c.reply({id:1,result:simulate(requests[0],engine)});
 let seq=4;
 for(const at of [t+12,t+24,t+36,t+48,t+59]){
   emit(seq++,at,11);const m=requests.at(-1);c.reply({id:m.id,result:simulate(m,engine)});
 }
 emit(seq,t+60,13);const m=requests.at(-1);
 assert.deepEqual(m.updates.map(rows=>[rows.length,rows.at(-1).confirmed,rows.at(-1).close]),[[6,true,11],[1,false,13]]);
 assert.doesNotThrow(()=>simulate(m,engine));
});
