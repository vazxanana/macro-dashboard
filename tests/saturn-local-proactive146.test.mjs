import test from 'node:test';
import assert from 'node:assert/strict';
import proactive from '../assets/saturn-proactive.js';

function rig(){
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const p={now:Date.UTC(2026,4,5,12),reads:0,writes:0,same:true};
 const quote={close:100,time:p.now/1000-30};
 const alerts=[110,90.5,111,112,113,114,115,110,120].map((price,i)=>({
  u:'alice',k:'xau',id:'secret-'+i,p:price,d:price<100?'b':'a',active:true,muted:false
 }));
 const c=proactive.create({u:'alice',desk:{key:k=>k,name:()=> 'Gold'},now:()=>p.now,
  world:{alerts:()=>[],lines:()=>[],events:()=>[],journal:()=>[],accountAlerts:()=>({u:'alice',alerts}),
   candles(k,tf){p.reads++;return tf==='1m'?[quote]:Array(10).fill({high:130,low:70});}},
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>{p.writes++;disk.set(k,v);}})});
 return Object.assign(p,{alerts,quote,send:()=>c.suggest({market:'xau',sameChart:()=>p.same}),ask:q=>c.heard(q)?.text});
}

test('numbered pages compare relative and absolute distances against one quote',async()=>{
 const p=rig();
 assert.match(await p.send(),/show all nearby alerts/);
 const writes=p.writes;
 p.quote.close=150;
 assert.match(p.ask('show all nearby alerts'),/1\. 110 .*Page 1 of 2 .*7 distinct levels/);
 assert.match(p.ask('next alert page'),/7\. 115 .*Page 2 of 2/);
 assert.match(p.ask('next alert page'),/Already on the last/);
 assert.match(p.ask('explain level seven'),/exactly at the cutoff of 15/);
 // 110 is closer by percentage than 90.5, but farther in price units.
 assert.match(p.ask('sort them by gap'),/1\. 90\.5 .*2\. 110 .*order differed/);
 assert.match(p.ask('compare alerts one and two'),/19\.5 apart.*absolute gap — level 1.*percentage of target — level 2/);
 assert.match(p.ask('show the closest level on each side'),/90\.5 .*110 .*19\.5 apart/);
 assert.equal(p.reads,2);
 assert.equal(p.writes,writes);
});

test('filter stays local and a removal cannot silently change the selected numbers',async()=>{
 const p=rig();await p.send();
 assert.match(p.ask('compare alerts 1 and 2'),/first to see the numbered levels/);
 p.ask('which alerts were above price?');
 assert.doesNotMatch(p.ask('sort them by gap'),/90\.5|secret/);
 p.alerts[2].muted=true;
 assert.match(p.ask('inspect level 2'),/eligible levels changed/);
 assert.match(p.ask('inspect level 2'),/first to see the numbered levels/);
 p.alerts[2].muted=false;
 assert.doesNotMatch(p.ask('show all nearby alerts'),/111 \(/);
});

test('chart, age and unrelated actions retire numbered responses',async()=>{
 for(const end of [p=>p.same=false,p=>p.now+=570000,p=>p.ask('compare alerts 1 and 2 then cancel them')]){
  const p=rig();await p.send();p.ask('show all nearby alerts');
  end(p);
  assert.equal(p.ask('compare alerts 1 and 2'),undefined);
 }
});
