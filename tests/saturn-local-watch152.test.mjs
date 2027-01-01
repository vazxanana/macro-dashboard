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

test('change one edge and keep the selected target by price through renumbering',async()=>{
 const p=await alerts();
 check(p,100);
 const reads=p.reads;
 p.ask('show alerts between 90 and 120');
 p.ask('band target two');
 assert.match(p.ask('no, change the lower edge to 100'),/Only in first .*90.*Kept 110 as band target #1/);
 assert.match(p.ask('this band target'),/#1 110/);
 assert.match(p.ask('restore the previous alert band'),/Restored the previous band/);
 assert.match(p.ask('this band target'),/#2 110/);
 assert.equal(p.reads,reads);
});
test('hypotheticals and invalid edits leave comparison and target position untouched',async()=>{
 const p=await alerts();
 check(p,100);
 p.ask('show alert band from 90 to 110');
 p.ask('last band target');
 assert.match(p.ask('what if the upper edge was 120?'),/Hypothetical.*Only in second .*120/);
 assert.match(p.ask('change lower edge to 130'),/unchanged/);
 assert.match(p.ask('set the upper edge to 120?'),/Hypothetical/);
 assert.match(p.ask('compare alert bands'),/two different/);
 assert.match(p.ask('this band target'),/90 to 110.*#2 110/);
});
test('compare inclusive edges, filter members and avoid silently choosing a replacement',async()=>{
 const p=await alerts();
 check(p,100);
 p.ask('show levels from 90 to 110');
 assert.match(p.ask('i meant 110 to 120'),/Shared edge 110.*selected level is outside/);
 assert.match(p.ask('this band target'),/give a band number/);
 assert.match(p.ask('which alerts are in both bands?'),/Shared \(1\) — 110/);
 assert.match(p.ask('which targets were added to the alert band?'),/Only in second \(1\) — 120/);
 assert.match(p.ask('which alerts were removed from the alert band?'),/Only in first \(1\) — 90/);
});
test('recheck clears both cursors and withdrawal retires both filters',async()=>{
 const p=await alerts();
 check(p,100);
 p.ask('show levels from 90 to 110');
 p.ask('change upper edge to 120');
 check(p,101);
 p.ask('restore the previous alert band');
 assert.match(p.ask('this band target'),/give a band number/);
 p.rows[1].muted=true;
 assert.match(p.ask('compare alert bands'),/levels changed/);
 assert.match(p.ask('restore the previous alert band'),/Name the alert band/);
});
