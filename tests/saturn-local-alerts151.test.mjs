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

test('band edges are inclusive and the nearest tie does not renumber the original list',async()=>{
 const p=await alerts();
 check(p,100);
 const reads=p.reads;
 assert.match(p.ask('show watched levels between 90 and 110'),/2 distinct watched levels, 2 nearby.*#1 90.*#2 110/);
 assert.match(p.ask('closest band target'),/#1 90.*2 tied/);
 assert.match(p.ask('next band target'),/#2 110.*upper edge 0/);
 assert.match(p.ask('next band target'),/kept your position/);
 assert.match(p.ask('this band target'),/#2 110/);
 assert.match(p.ask('band target one'),/#1 90/);
 assert.equal(p.reads,reads);
});
test('quote positions are endpoints only and do not assert a trade or path',async()=>{
 const p=await alerts();
 check(p,102);
 p.ask('show alert band from 102 to 105');
 assert.match(p.ask('compare alert band quotes'),/2 below.*lower edge.*Only the later quote.*path between quotes is unknown/);
 assert.match(p.ask('compare alert band quotes since the last check'),/two recent/);
 check(p,111);
 assert.match(p.ask('did price cross the alert band?'),/opposite sides.*Same minute.*do not confirm/);
 assert.match(p.ask('compare alert band quotes since the previous check'),/Only the earlier quote.*unknown/);
});
test('nearest levels flank an empty band and exact targets differ from opposite-side alerts',async()=>{
 const p=await alerts();
 check(p,120);
 assert.match(p.ask('which targets are between 90.01 and 109.99?'),/0 distinct/);
 assert.match(p.ask('show alert band neighbours'),/Nearest below — 90.*Nearest above — 110/);
 assert.match(p.ask('show levels from 100 to 1,000'),/#1 110 — opposite side.*#2 120 — at quote/);
 assert.match(p.ask('show levels from 90 to 1,00'),/lower first/);
 assert.match(p.ask('show alert band'),/Name the alert band/);
});
test('new checks reset the cursor and a withdrawn target retires the band',async()=>{
 const p=await alerts();
 assert.match(p.ask('show alerts between 90 and 120'),/fresh comparison/);
 check(p,105);
 p.ask('show alerts between 90 and 120');
 check(p,106);
 assert.match(p.ask('next band target'),/give a band number/);
 p.rows[1].muted=true;
 assert.match(p.ask('first band target'),/levels changed/);
 assert.doesNotMatch(p.ask('show alerts between 90 and 120'),/#1 90|private-/);
 check(p,null);
 assert.match(p.ask('show alert band'),/fresh comparison/);
 p.now+=600000;
 assert.equal(p.ask('show alert band'),undefined);
});
