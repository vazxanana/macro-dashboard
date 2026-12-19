import test from 'node:test';
import assert from 'node:assert/strict';
import {experiment,monthly,goldShadow} from './monthly.mjs';
import {START} from './run.mjs';

const day=86400;
const row=(t,end,net,rule='g1',key='xau:1')=>({t,end,net,rule,key,day:Math.floor(t/day)});
const trade=(id,t,kind='g1',R=2)=>({id,kind:'obsidian-'+kind,market:'xau',side:1,t,
  first:t+1,src:'live',entry:4000,stop:3990,target:4020,endT:t+300,status:'time',R});
test('pause uses only accepted exits strictly before the next entry and resets at midnight',()=>{
 const rows=[row(10,20,-1),row(15,18,-1),row(20,25,2),row(30,40,2),row(50,60,2,'g2'),row(day,day+10,1)];
 assert.deepEqual(experiment(rows,'pause').map(x=>x.t),[10,20,50,day]);
});
test('opposite side is blocked only on the occupied instrument',()=>{
 const rows=[row(1,10,1),row(2,15,-1,'g2','xau:-1'),row(3,14,1,'l8','nas100:1'),row(10,20,1)];
 assert.deepEqual(experiment(rows,'oneMarket').map(x=>x.t),[1,3,10]);
});
test('a January position blocks February capacity and removing the rule frees it',()=>{
 const feb=Date.UTC(2026,1,1)/1000;
 const r=monthly([trade('a',feb-60,'g2',-1),trade('b',feb)]);
 assert.equal(r.months.Jan.control.n,1);
 assert.equal(r.months.Feb.control.n,0);
 assert.equal(r.months.Feb.g2.n,1);
 assert.equal(r.attribution.g2.omissionDelta,3);
});
test('legacy targets, open trade exclusion and empty periods',()=>{
 const t=Date.UTC(2026,3,1)/1000;
 const r=monthly([{...trade('a',t),target:4060},{...trade('b',t+500),status:'open',endT:null,R:null}]);
 assert.equal(r.all.control.legacy,1);
 assert.equal(r.all.control.n,1);
 assert.equal(r.all.control.open,1);
 assert.equal(r.months.Feb.control.net,0);
});
test('gold shadow checks targets, ignores old rows and freezes at 150',()=>{
 const records=Array.from({length:152},(_,i)=>trade(String(i),START+(i-1)*day,i%2?'g2':'g3'));
 const desk={records,at:new Date((START+152*day)*1000).toISOString()};
 assert.equal(goldShadow(desk).withG2.n,150);
 assert.equal(goldShadow(desk).withoutG2.n,75);
 records[1].target=4060;
 assert.match(goldShadow(desk).status,/invalid/);
});
