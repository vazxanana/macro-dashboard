import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,30)/86400000;
 let now=new Date(2026,11,30,12).getTime();
 const item={kind:'mistake',id:42,at:d-12,text:'chasing entries',works:'pause and check the plan',
  days:[d-13,d-10,d-10,d-9,d-8,d-5,d-1,d],kept:[d-12,d-8,d-6,d-4,d-4,d+1]};
 const data={items:[{kind:'goal',text:'keep a journal',at:d-15,id:7},item]};
 const c=C.create({u:'sam',now:()=>now,store:()=>({
  getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('review should be read only')
 })});
 return {item,d,data,c,ask:q=>{c.heard(q);return c.turn(q)?.text||'';},tick:ms=>{now+=ms;}};
}
test('one avoidance closes one group and a pending group stays out of the median',()=>{
 const p=fixture(),text=p.ask('How quickly do I bounce back after mistake 2?');
 assert.match(text,/Median across 2 intervals — 2\.5 days/);
 assert.match(text,/No clear avoidance report yet after 29 Dec/);
 const dates=p.ask('show recovery dates');
 assert.match(dates,/20 Dec, 21 Dec → avoided on 24 Dec \(4 days\)/);
 assert.match(dates,/No report — 23 Dec/);
 assert.match(dates,/Conflicting reports — 22 Dec/);
 assert.doesNotMatch(dates,/17 Dec|31 Dec/);
});
test('next day reports use calendar days and leave tomorrow out',()=>{
 const p=fixture();p.ask('show my slip recovery');
 const text=p.ask('what happened the day after each slip?');
 assert.match(text,/Another slip — 21 Dec, 30 Dec/);
 assert.match(text,/Avoided — 26 Dec/);
 assert.match(text,/Conflicting reports — 22 Dec/);
 assert.match(text,/Tomorrow is still ahead/);
 assert.match(p.ask('what about my last slip?'),/30 Dec \(today\).*pause and check the plan/s);
});
test('most recent slip can have a different gap from the first slip in its group',()=>{
 const p=fixture();p.item.days=[p.d-4,p.d-3];p.item.kept=[p.d-1];
 assert.match(p.ask('review recovery for mistake 2'),/One interval — 3 days/);
 assert.match(p.ask('how long since my last slip?'),/29 Dec, 2 days later/);
 p.item.days=[p.d-13,p.d-1];
 assert.match(p.ask('show slip recovery'),/No clear slip reports/);
});
test('ambiguous, stale, replaced and paused references do not reveal dates',()=>{
 const p=fixture();p.data.items.push({...p.item,id:50,text:'jumping in too early'});
 assert.match(p.ask('show slip recovery'),/Which mistake.*2\. chasing entries.*3\. jumping in/s);
 p.ask('show recovery for mistake 2');p.tick(600001);
 assert.doesNotMatch(p.ask('show recovery dates'),/chasing entries|20 Dec/);
 p.ask('show recovery for mistake 2');p.item.text='changed entry';
 assert.doesNotMatch(p.ask('show recovery dates'),/changed entry|20 Dec/);
 p.ask('show recovery for mistake 2');p.data.paused=true;
 assert.match(p.ask('show recovery dates'),/paused/);
 p.data.paused=false;p.ask('show recovery for mistake 2');p.c.release();
 assert.doesNotMatch(p.ask('show recovery dates'),/changed entry|20 Dec/);
});
