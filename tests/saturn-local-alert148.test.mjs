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

test('compare the last two verified rechecks without extra quote reads',async()=>{
 const p=await alerts();
 p.ask('show all nearby alerts');
 check(p,104);
 assert.match(p.ask('compare the last two alert rechecks'),/two recent successful/);
 check(p,102);
 const reads=p.reads;
 assert.match(p.ask('show the gap history for alert one'),/same minute candle.*110 — gap 10 → 6 → 8 \(farther\).*do not confirm/);
 assert.match(p.ask('which alerts got closer since the previous recheck?'),/1 matching target\. 90/);
 assert.match(p.ask('which alerts got closer?'),/110 — gap 10 → 8/);
 assert.match(p.ask('which alerts reversed direction?'),/3 matching targets/);
 assert.equal(p.reads,reads);
});

test('rolling checks distinguish stable gaps from continued moves and exact hits',async()=>{
 const p=await alerts();
 check(p,104);
 check(p,106);
 assert.match(p.ask('which alerts kept getting closer'),/2 matching targets/);
 assert.match(p.ask('which alerts kept moving away'),/1 matching target\. 90/);
 check(p,106);
 assert.match(p.ask('which alerts stayed the same distance since the prior recheck'),/3 matching targets/);
 assert.match(p.ask('which alerts reversed direction'),/0 matching targets/);
 check(p,110);
 assert.match(p.ask('compare the last 2 alert rechecks'),/110 — gap 10 → 4 → 0 \(at target\)/);
});

test('invalid quotes never become baselines and withdrawn numbers require a new list',async()=>{
 const p=await alerts();
 check(p,102);
 check(p,null);
 assert.match(p.ask('compare the last two alert rechecks'),/fresh comparison/);
 check(p,103);
 assert.match(p.ask('show gap history for level one'),/number the original/);
 p.ask('show all nearby alerts');
 assert.match(p.ask('show gap history for level one'),/10 → 8 → 7/);
 assert.match(p.ask('show gap history for level 0'),/Choose a level/);
 p.rows[1].muted=true;
 assert.match(p.ask('show gap history for level two'),/levels changed/);
 assert.doesNotMatch(p.ask('compare the last two alert rechecks'),/90 — gap/);
});
