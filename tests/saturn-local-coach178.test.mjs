import test from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';
const start='compare goal one with mistakes two and three';
function fixture(){
 let now=new Date(2027,0,16,12).getTime();
 const d=Date.UTC(2027,0,16)/864e5;
 const items=['Finish my journal','Rush the review','Skip the checklist'].map((text,k)=>({
  text,id:k+1,kind:k?'mistake':'goal',days:[],kept:[],at:d-11
 }));
 items[1].works='Pause before review';
 for(let i=0;i<12;i++){
  const group=i%4;
  for(const [k,bad] of [group===3,group&1,group&2].entries())items[k][bad?'days':'kept'].push(d-i);
 }
 const data={items};
 const c=coach.create({u:'private',now:()=>now,store:()=>({getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('unexpected write')})});
 return {d,data,items,advance:ms=>now+=ms,ask(q){assert.ok(c.ownsPractice(q),q);c.heard(q);return c.practiceFollowup(q).text;}};
}
test('compare four groups without attaching cause and isolate either mistake',()=>{
 const {ask}=fixture();
 assert.match(ask(start),/12 complete, 0 excluded.*Neither • 0 of 3.*Both • 3 of 3.*100 percentage points higher.*cannot establish cause/s);
 assert.match(ask('isolate the first mistake'),/First only vs neither.*Both vs second only/s);
 assert.match(ask('isolate the second mistake'),/Second only vs neither.*Both vs first only/s);
 assert.match(ask('how can i avoid both?'),/both, goal missed.*neither, goal met.*Pause before review/s);
 assert.match(ask('use the last 7 days'),/7 complete.*need three clear dates/s);
});
test('shift the goal independently and exclude unresolved or ambiguous reports',()=>{
 const {ask,items,d}=fixture();
 items[1].days.push(d-1,d,d+1);
 items[2].days=items[2].days.filter(n=>n!==d-2);
 assert.match(ask(start),/10 complete, 2 excluded/);
 assert.match(ask('show excluded dates'),/16 Jan • first conflicting.*14 Jan • second missing/s);
 assert.match(ask('compare next day outcomes'),/10 complete, 1 excluded/);
 assert.match(ask('show excluded dates'),/14 Jan → 15 Jan • second missing/);
 assert.match(ask('show missed goal dates'),/12 Jan → 13 Jan • Neither • goal missed/);
});
test('defend against duplicated references, changed reports, pause and expiry',()=>{
 const a=fixture();assert.match(a.ask('compare goal 1 with mistakes 2 and 2'),/two different/);
 a.ask(start);a.items[0].text='New task';
 assert.match(a.ask('show both dates'),/out of date/);
 const b=fixture();b.ask(start);b.data.paused=true;
 assert.match(b.ask('show all combinations'),/paused/);
 const c=fixture();c.ask(start);c.advance(600000);
 assert.match(c.ask('show neither dates'),/out of date/);
});
