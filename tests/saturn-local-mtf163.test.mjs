import test from 'node:test';
import assert from 'node:assert/strict';
import M from '../assets/saturn-mtf.js';

function fixture(){
 const ref=1800000000;
 const at=n=>ref+n*900;
 const row=(n,touch=false)=>({time:at(n),open:104,high:105,low:touch?100:103,close:touch?101:104});
 const src=(f,closed,base,confirm,high)=>({f,closed,r:{relevant:{demand:{time:at(base),confirmed:at(confirm),low:100,high}}}});
 const fast=Array.from({length:16},(_,i)=>row(i-16,[4,8,11,12,14].includes(i)));
 const d={market:'xau',ref,price:104,fmt:String,reads:[
  src('1h',[row(-16),row(-12,true),row(-8),row(-4)],-12,-8,104),
  src('15m',fast,-12,-11,102)
 ]};
 let prior={side:'demand',position:0,visits:{frame:'15m',n:3,returns:{frame:'15m',count:2}}};
 const ask=q=>{
   const parsed=M.overlapQuestion(q,prior);
   assert.ok(parsed?.visits,q);
   const reply=M.overlapVisits(d,prior,parsed.visits);
   if(reply.ok)prior={...prior,visits:reply.visits};
   return reply;
 };
 return {d,at,ask,selection:()=>prior.visits};
}
test('confirmation uses the end of the slower confirming candle, not its opening timestamp',()=>{
 const {ask,selection}=fixture();
 assert.match(ask('which zone confirmed last?').text,/Last • H1 demand.*H1 demand .*confirmation close 104.*M15 demand/s);
 assert.match(ask('was that overlap confirmed then?').text,/Visit 3 .*began before confirmation and extended beyond/s);
 assert.equal(selection().returns.count,2);
 assert.match(ask('compare visits after confirmation across timeframes').text,/H1 • 1 full candle.*M15 • 4 full candles.*1 after, 2 before, 1 spanning, 0 with unknown start/s);
});
test('timing filters keep chronological visit numbers and a failed move preserves the selection',()=>{
 const {ask,selection}=fixture();
 assert.match(ask('show visits after confirmation on M15').text,/1 matching after confirmation • visits 4/);
 assert.match(ask('first returned overlap visit after confirmation').text,/Visit 4 .*returned/s);
 assert.match(ask('was this visit after confirmation?').text,/started after all source confirmations/);
 assert.equal(ask('next overlap visit after confirmation').ok,false);
 assert.equal(selection().n,4);
 assert.match(ask('last overlap visit before confirmation').text,/Visit 2 /);
 assert.match(ask('first visit spanning confirmation').text,/Visit 3 /);
});
test('a missing approach is not counted as a new visit after confirmation',()=>{
 const {d,ask}=fixture();
 d.reads[1].closed.splice(13,1);
 assert.match(ask('count visits after confirmation').text,/0 after, 2 before, 1 spanning, 1 with unknown start/);
 assert.equal(ask('longest visit after confirmation').ok,false);
 assert.match(ask('last overlap visit').text,/Visit 4 /);
 assert.match(ask('was this visit too early?').text,/start is unknown/);
});
test('missing source times, unclosed confirmations and interrupted formation cannot be inferred',()=>{
 const {d,ask,at,selection}=fixture();
 const z=d.reads[0].r.relevant.demand;
 delete z.confirmed;
 assert.equal(ask('when did this overlap form?').ok,false);
 z.confirmed=at(-8);
 d.ref=at(-5);
 assert.equal(ask('which zone confirmed last').ok,false);
 d.ref=at(0);
 d.reads[0].closed[2].time=z.confirmed=at(-7);
 assert.match(ask('show overlap confirmation times').text,/gap interrupts/);
 assert.equal(selection().n,3);
});
