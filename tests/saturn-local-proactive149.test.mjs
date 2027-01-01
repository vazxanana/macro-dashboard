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

test('quote time and check time stay distinct, no hidden reads or reshuffling of original numbers',async()=>{
 const p=await alerts();
 p.ask('show all nearby alerts');
 assert.match(p.ask('which alerts need attention?'),/fresh comparison/);
 check(p,100);
 p.now+=5000;
 const reads=p.reads;
 assert.match(p.ask('how fresh is that quote?'),/65 seconds ago.*Checked 5 seconds ago.*Same minute/);
 assert.match(p.ask('which targets need my attention now?'),/2 tied for closest.*do not confirm/);
 check(p,99.5);
 assert.match(p.ask('show my alert shortlist'),/absolute gap.*1. 90 — gap/);
 assert.match(p.ask('rank watched targets by percentage'),/percentage of target.*1. 110 — gap/);
 assert.match(p.ask('show gap history for alert one'),/110 — gap/);
 assert.equal(p.reads,reads+1);
});
test('updated bracket and shortlist support a new arrival and a fresh direction change',async()=>{
 const p=await alerts();
 check(p,104);
 check(p,105);
 const reads=p.reads;
 assert.match(p.ask('show updated bracket'),/Below — 90.*Above — 110/);
 assert.match(p.ask('which watched targets should i check first?'),/120 — gap 20 → 15.*entered cutoff/);
 assert.match(p.ask('explain shortlisted alert one'),/Shortlisted alert 1 of 3.*Previous recheck gap 6 → 5 .*closer/);
 assert.match(p.ask('next shortlisted alert'),/Shortlisted alert 2 of 3/);
 assert.match(p.ask('shortlisted alert 0'),/kept your position/);
 assert.match(p.ask('this watched target'),/Shortlisted alert 2 of 3/);
 assert.match(p.ask('previous watched target'),/Shortlisted alert 1 of 3/);
 assert.equal(p.reads,reads);
});
test('target hits and side changes never imply firing or create recommendations',async()=>{
 const p=await alerts();
 check(p,110);
 assert.match(p.ask('show my alert shortlist'),/At target in this quote — 110.*1. 120.*do not confirm/);
 check(p,114);
 assert.match(p.ask('next watched target'),/starts a new selection/);
 assert.match(p.ask('show updated bracket'),/1 opposite-side target excluded.*Below — none nearby.*Above — 120/);
 check(p,125);
 assert.match(p.ask('show alert priorities'),/No remaining target.*do not confirm/);
});
test('withdrawn targets, stale evidence and failed checks prevent stale shortlist reuse',async()=>{
 const p=await alerts();
 check(p,103);
 p.ask('show watched targets');
 p.rows[1].muted=true;
 assert.match(p.ask('next watched target'),/targets changed/);
 assert.doesNotMatch(p.ask('show watched targets'),/90 — gap/);
 check(p,null);
 assert.match(p.ask('show watched targets'),/fresh comparison/);
 p.now+=600000;
 assert.equal(p.ask('show watched targets'),undefined);
});
