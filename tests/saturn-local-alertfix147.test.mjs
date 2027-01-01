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

test('the same original numbers can be compared after the quote changes',async()=>{
 const p=await alerts();
 assert.match(p.ask('show all nearby alerts'),/1\. 110/);
 p.quote.close=94;
 p.ask('recheck nearby alerts');
 assert.match(p.ask('compare alerts one and two now'),/Level 1 .*110 .*outside nearby selection.*Level 2 .*90 .*level 1 originally, level 2 now/);
 assert.match(p.ask('compare alerts one and one now'),/different numbers/);
 p.rows[1].muted=true;
 assert.match(p.ask('compare alerts one and two now'),/levels changed/);
 assert.equal(p.reads,3);
});
test('exact hits and equal distances are distinct from nearby targets',async()=>{
 const p=await alerts();
 p.quote.close=110;
 p.ask('recheck nearby alerts');
 assert.match(p.ask('which alerts are at target?'),/110 .*at target.*do not confirm/);
 assert.match(p.ask('which levels are nearby now?'),/1 target.*120/);
 p.quote.close=120;
 p.ask('refresh nearby alerts');
 assert.match(p.ask('which alerts stayed the same distance?'),/110 .*opposite side/);
});
test('a rolled back clock or malformed quote cannot replace alert evidence',async()=>{
 const p=await alerts();
 p.now+=2000;
 p.ask('refresh nearby alerts');
 p.now-=1000;
 assert.match(p.ask('show the alert update'),/fresh comparison/);
 p.now+=1000;
 assert.match(p.ask('show the alert update'),/fresh comparison/);
 for(const bad of [true,[101],{}]){
  p.quote.close=bad;
  assert.match(p.ask('refresh nearby alerts'),/couldn’t verify/);
 }
});
