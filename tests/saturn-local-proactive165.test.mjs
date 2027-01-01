import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

async function review(data){
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 let now=new Date(2026,4,11,9).getTime(),reads=0,visible=true;
 const journal=data.map(([day,hour,plan],id)=>({id,u:'alice',symbol:'xau',plan,
  closedAt:new Date(2026,4,day,hour).toISOString()}));
 const world={alerts:()=>[],lines:()=>[],events:()=>[],accountAlerts:()=>({u:'alice',alerts:[]}),
  journal:()=>{reads++;return journal;}};
 const c=P.create({u:'alice',now:()=>now,world,desk:{key:k=>k,name:()=> 'Gold'},
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)})});
 const result=await c.suggest({market:'xau',sameChart:()=>visible});
 return {result,ask:q=>c.heard(q)?.text,reads:()=>reads,leave:()=>visible=false,expire:()=>now+=600000};
}
const entries=[[11,8,'no'],[10,16,'yes'],[9,6,'no'],[8,18,'no'],[7,5,'yes']];

test('a repeated close window invites a grounded comparison',async()=>{
 const r=await review(entries);
 assert.match(r.result,/this local time window span 2 dates/);
 assert.match(r.ask('what about this time of day?'),/Morning .*2 of 2 marked.*entries 1, 3.*Other closes.*1 of 3 marked.*66.7 percentage points/s);
 assert.match(r.ask('compare times of day'),/Overnight .*Morning .*Afternoon .*Evening /s);
 assert.match(r.ask('what about weekends'),/Weekend .*1 of 2 marked.*lower/s);
 assert.match(r.ask('what about this weekday'),/Monday .*1 of 1 marked/);
 assert.match(r.ask('group matches by days of the week'),/Sunday .*Monday /s);
 assert.equal(r.reads(),1);
});

test('a cluster in one day never establishes recurrence',async()=>{
 const r=await review([[11,8,'no'],[11,7,'no'],[11,6,'no'],[10,13,'yes']]);
 assert.doesNotMatch(r.result,/this local time window/);
 assert.match(r.ask('is this all from one day'),/3 matches across 1 distinct local date\./);
 assert.match(r.ask('what about mornings'),/at least two dates/);
 assert.match(r.ask('what about evening'),/no included entries/);
});

test('a review uses temporary edits and never interprets missing marks as nonmatches',async()=>{
 const r=await review([...entries.slice(0,4),[7,5,null]]);
 assert.match(r.ask('show mornings'),/1 unmarked.*complete marks/s);
 r.ask('show the marks');
 r.ask('exclude entry 5 from this review');
 assert.match(r.ask('show mornings'),/50 percentage points.*Temporary edits included/s);
 r.ask('undo review change');
 assert.match(r.ask('show mornings'),/1 unmarked/);
 r.leave();
 assert.equal(r.ask('show mornings'),undefined);
 const next=await review(entries);
 next.expire();
 assert.equal(next.ask('compare dates'),undefined);
});
