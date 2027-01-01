import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 let clock=new Date(2026,11,29,12).getTime(),writes=0;
 const d=Date.UTC(2026,11,29)/86400000;
 let record={items:[
  {kind:'goal',text:'daily checklist',id:3,at:d-7,days:[d-3,d-1],kept:[d]},
  {kind:'mistake',text:'skip checks',id:5,at:d-5,days:[d-2],kept:[d-2,d]}
 ]};
 const c=Coach.create({u:'local',now:()=>clock,store:()=>({
  getItem:()=>JSON.stringify(record),setItem:(_,value)=>{writes++;record=JSON.parse(value);}
 })});
 return {d,ask:q=>{c.heard(q);return c.turn(q)?.text||'';},tick:n=>clock+=n,get record(){return record;},get writes(){return writes;}};
}
test('preview a joined streak and both transitions without changing reports',()=>{
 const f=fixture();
 f.record.items[0].kept=[f.d-2,f.d];
 assert.match(f.ask('fix goal 1 yesterday to met'),/2 met, 2 missed, 0 conflicting → 3 met, 1 missed/);
 assert.match(f.ask('what would that change?'),/Clear reports • 4 → 4/);
 const runs=f.ask('show affected streaks');
 assert.match(runs,/met on 3 consecutive days \(2026-12-27 to 2026-12-29\)/);
 assert.match(runs,/met 1 → 3/);
 assert.match(f.ask('show adjacent pairs'),/setback → maintained[\s\S]*recovery → maintained/);
 assert.equal(f.writes,0);
});
test('conflicts never count as slips or avoided before a correction',()=>{
 const f=fixture();
 Object.assign(f.record.items[1],{days:[f.d-2,f.d-1,f.d],kept:[f.d-1]});
 f.ask('fix mistake two yesterday to slipped');
 assert.match(f.ask('show impact'),/2 slips, 1 conflicting → 0 avoided, 3 slips, 0 conflicting/);
 assert.equal(f.ask('show repeats').match(/→ repeat/g)?.length,2);
 assert.match(f.ask('show streaks'),/slip 1 → 3/);
 f.ask('cancel correction');
 assert.match(f.ask('fix mistake 2 yesterday to avoided?'),/1 avoided, 2 slips, 0 conflicting.*Nothing queued/);
 f.ask('confirm correction');
 assert.equal(f.writes,0);
});
test('browse days and saved reports without moving the correction target',()=>{
 const f=fixture();
 f.ask('fix goal 1 yesterday to unreported');
 assert.match(f.ask('previous day'),/2026-12-27 • unreported/);
 assert.match(f.ask('original date'),/2026-12-28 • missed → unreported/);
 assert.match(f.ask('previous report'),/2026-12-26 • missed.*2 days apart/s);
 assert.match(f.ask('previous report'),/kept your position/);
 assert.match(f.ask('next day'),/2026-12-27 • unreported/);
 assert.match(f.ask('first day'),/2026-12-22 • unreported/);
 assert.match(f.ask('last report'),/2026-12-29 • met/);
 assert.equal(f.writes,0);
 assert.match(f.ask('confirm correction'),/Corrected/);
 assert.deepEqual(f.record.items[0].days,[f.d-3]);
 f.ask('undo that');
 assert.deepEqual(f.record.items[0].days,[f.d-3,f.d-1]);
});
test('browsing never extends expiry or uses a stale snapshot',()=>{
 for(const mutate of [f=>f.tick(1),f=>f.record.items.reverse(),f=>f.record.paused=true]){
  const f=fixture();
  f.ask('fix goal 1 yesterday to met');
  f.tick(119999);
  f.ask('show impact');
  mutate(f);
  assert.match(f.ask('next report'),/expired or your records changed/);
  f.ask('confirm correction');
  assert.equal(f.writes,0);
 }
});
