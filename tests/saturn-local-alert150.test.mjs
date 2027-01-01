import test from 'node:test';
import assert from 'node:assert/strict';
import proactive from '../assets/saturn-proactive.js';

async function alerts(){
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const p={now:Date.UTC(2026,4,5,12),reads:0};
 p.quote={close:100,time:p.now/1000-60};
 p.rows=[110,90,120].map((price,i)=>({u:'alice',k:'xau',id:'private-'+i,p:price,d:price<100?'b':'a',active:true,muted:false}));
 const c=proactive.create({u:'alice',desk:{key:k=>k,name:()=> 'Gold'},now:()=>p.now,
  world:{alerts:()=>[],lines:()=>[],events:()=>[],journal:()=>[],accountAlerts:()=>({u:'alice',alerts:p.rows}),
   candles(k,tf){p.reads++;return tf==='1m'?[p.quote]:Array(10).fill({high:130,low:70});}},
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)})});
 await c.suggest({market:'xau'});
 p.ask=q=>c.heard(q)?.text;
 return p;
}

function check(p,price){
 p.quote.close=price;
 return p.ask('recheck nearby alerts');
}

test('compare ranks at the same quote pair without disturbing the selected target or fetching data',async()=>{
 const p=await alerts();
 check(p,99.5);
 assert.match(p.ask('compare my alert priorities'),/two recent successful checks/);
 check(p,101);
 p.ask('show my alert shortlist');
 p.ask('next watched target');
 const reads=p.reads;
 assert.match(p.ask('compare the last two alert shortlists'),/same minute candle.*110 — #2 .*→ #1 .*90 — #1 .*→ #2/);
 assert.match(p.ask('explain alert rank change one'),/No longer ahead — 90/);
 assert.match(p.ask('next rank change'),/Now ahead — 110/);
 assert.match(p.ask('next rank change'),/kept your position/);
 assert.match(p.ask('this watched target'),/Shortlisted alert 2 of 2.*90 — gap/);
 assert.match(p.ask('which targets moved up?'),/110 — #2/);
 assert.match(p.ask('which targets moved down?'),/90 — #1/);
 assert.equal(p.reads,reads);
});
test('tie changes and sort changes are distinct',async()=>{
 const p=await alerts();
 check(p,100);
 check(p,99.5);
 p.ask('rank watched targets by percentage');
 assert.match(p.ask('compare alert priorities'),/percentage of target.*No shortlist membership/);
 assert.match(p.ask('compare alert priorities by gap'),/absolute gap.*90 — tied #1 .*→ #1 .*110 — tied #1 .*→ #2/);
 assert.match(p.ask('first priority change'),/Tied peers at displayed precision 1 → 0/);
 assert.match(p.ask('which alerts held their rank?'),/90 — tied #1/);
});
test('entries and departures distinguish cutoff, quote equality and side changes',async()=>{
 const p=await alerts();
 check(p,104);check(p,105);
 assert.match(p.ask('which alerts joined the alert shortlist?'),/120 — outside cutoff .*→ tied #2/);
 assert.match(p.ask('explain rank change one'),/Previously outside cutoff/);
 check(p,110);
 assert.match(p.ask('which alerts left the alert shortlist?'),/110 .*→ at target.*90 .*→ outside cutoff.*do not confirm/);
 check(p,105);check(p,114);
 assert.match(p.ask('which levels dropped out of my alert shortlist?'),/110 .*→ opposite side/);
});
test('withdrawals, failures, new checks and expiry invalidate old comparisons',async()=>{
 const p=await alerts();
 check(p,99);check(p,101);
 p.ask('show alert rank changes');
 p.rows[1].muted=true;
 assert.match(p.ask('explain rank change one'),/current change numbers/);
 assert.doesNotMatch(p.ask('compare alert priorities'),/90 —|private-/);
 check(p,105);
 assert.match(p.ask('first rank change'),/current change numbers/);
 check(p,null);
 assert.match(p.ask('compare alert priorities'),/fresh comparison/);
 p.now+=600000;
 assert.equal(p.ask('compare alert priorities'),undefined);
});
