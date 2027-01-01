import test from 'node:test';
import assert from 'node:assert/strict';
import proactive from '../assets/saturn-proactive.js';

function rig(){
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const fixture={now:Date.UTC(2026,4,5,12),same:true,reads:0,writes:0,alerts:[],device:[]};
 const account=(p,d='a')=>({u:'alice',k:'xau',id:'secret-'+p,p,d,active:true,muted:false});
 const quote={close:100,time:fixture.now/1000-30};
 const world={
  alerts:()=>fixture.device,lines:()=>[],events:()=>[],journal:()=>[],
  accountAlerts:()=>({u:'alice',alerts:fixture.alerts}),
  candles(k,tf){fixture.reads++;return tf==='1m'?[quote]:Array(10).fill({high:130,low:70});}
 };
 const c=proactive.create({u:'alice',desk:{key:k=>k,name:()=> 'Gold'},now:()=>fixture.now,world,
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>{fixture.writes++;disk.set(k,v);}})});
 fixture.alerts.push(account(110),account(90.5,'b'),account(120),account(101,'b'));
 fixture.device.push(account(114),account(110));
 return {fixture,quote,disk,account,send:()=>c.suggest({market:'xau',sameChart:()=>fixture.same}),ask:q=>c.heard(q)};
}

test('ranking can distinguish percentage and absolute gaps without new quotes or writes',async()=>{
 const {fixture,send,ask,quote,account}=rig();
 assert.match(await send(),/110/);
 const writes=fixture.writes;
 quote.close=111;
 fixture.alerts.push(account(102));
 const percent=ask('rank the alerts by percentage').text;
 assert.match(percent,/110 .*90\.5 .*114 /);
 assert.doesNotMatch(percent,/secret|alice|102 |120 |101 |111 /);
 assert.equal(percent.match(/110 \(/g).length,1);
 assert.match(ask('compare alerts by distance').text,/90\.5 .*110 .*order differed/);
 assert.match(ask('what was the cutoff?').text,/within 15 .*target price/);
 assert.equal(fixture.reads,2);
 assert.equal(fixture.writes,writes);
});
test('removed or muted alternatives cannot reappear in a follow-up',async()=>{
 const {fixture,send,ask}=rig();
 await send();
 assert.match(ask('which alert was next?').text,/90\.5/);
 fixture.alerts[1].muted=true;
 assert.match(ask('which level was next closest?').text,/114/);
 fixture.alerts[1].muted=false;
 fixture.device.length=0;
 const absent=ask('what else was nearby?').text;
 assert.match(absent,/verify another nearby target/);
 assert.doesNotMatch(absent,/90\.5|114/);
});
test('side filters use the delivered quote and omit ineligible and foreign targets',async()=>{
 const {fixture,send,ask,account}=rig();
 fixture.alerts.push({...account(92,'b'),u:'bob'});
 await send();
 assert.match(ask('which alerts were above price?').text,/110 .*114 /);
 const below=ask('were any levels below the quote?').text;
 assert.match(below,/90\.5/);
 assert.doesNotMatch(below,/92 |110 |114 /);
});
test('context, age, ownership and command boundaries revoke comparative replies',async()=>{
 for(const change of [r=>r.fixture.same=false,r=>r.fixture.now+=570000,r=>r.fixture.alerts[0].fired=true,
  r=>r.disk.set('ms-acct','{"u":"bob"}'),r=>r.ask('compare alerts by gap and delete them')]){
  const r=rig();
  await r.send();
  change(r);
  assert.equal(r.ask('what other alerts were close?'),null);
 }
});
