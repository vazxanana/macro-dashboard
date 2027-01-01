import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function journal(){
 let stamp=new Date(2026,11,29,12).getTime();
 const dates=(...days)=>days.map(x=>Date.UTC(2026,11,x)/86400000);
 const item=(id,text,days,kept,kind='mistake')=>({id,text,at:dates(1)[0],days:dates(...days),kept:dates(...kept),kind});
 const record={items:[
  {...item(1,'skip checks',[8,8,20,27,28,29],[9,21]),works:'read the checklist'},
  item(2,'rush decisions',[8,20,27,28,29],[9,27]),
  item(3,'miss notes',[8,27],[20,28]),
  item(4,'review the plan',[8,28],[20,27],'goal')]};
 const c=Coach.create({u:'review',now:()=>stamp,store:()=>({getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('read only')})});
 function ask(q){
  assert.ok(c.ownsPractice(q),q);
  c.heard(q);
  const reply=c.practiceFollowup(q);
  assert.equal(reply?.private,true,q);
  return reply.text;
 }
 return {ask,record,c,advance:n=>stamp+=n};
}
const start='When did my mistakes pile up?';
test('use distinct closed dates, exclude a contradictory report without losing two clear slips',()=>{
 const {ask}=journal();
 assert.match(ask(start),/4 days with at least two.*28 Dec/s);
 assert.match(ask('list clusters'),/1. 28 Dec.*2. 27 Dec.*3. 20 Dec.*4. 8 Dec/s);
 assert.match(ask('show gaps'),/Conflicting reports on 27 Dec/);
 assert.match(ask('show repeated pairs'),/skip checks.*rush decisions.*3 days/s);
 assert.match(ask('show repeated pair 1'),/3 of 4 days.*Both avoided on 1.*Cluster 4 • 8 Dec/s);
 assert.match(ask('what happened the next day?'),/still open/);
 assert.match(ask('older cluster'),/27 Dec.*skip checks.*miss notes/s);
 assert.match(ask('show the largest cluster'),/8 Dec.*3 reported/s);
 assert.match(ask('which goals did I miss that day?'),/review the plan.*missed/);
 assert.match(ask('did I recover the next day?'),/9 Dec.*avoided.*avoided.*missing/s);
 assert.match(ask('what can I practise?'),/read the checklist/);
});
test('changing the window resets the selection and an invalid number preserves it',()=>{
 const {ask}=journal();
 ask(start);ask('show cluster four');
 assert.match(ask('try the last 7 days'),/2 days with at least two.*28 Dec/s);
 assert.match(ask('open day 9'),/unchanged/);
 assert.match(ask('what happened the day before?'),/27 Dec.*conflict/s);
 ask('end the cluster review');
});
test('no stale names after report changes, account pauses or date changes',()=>{
 for(const change of [p=>p.record.items.reverse(),p=>p.record.paused=true,p=>p.advance(86400000),p=>p.advance(600001)]){
  const p=journal();p.ask(start);change(p);
  const msg=p.ask('older cluster');
  assert.match(msg,/expired|paused/);
  assert.doesNotMatch(msg,/skip checks/);
 }
});
test('an empty short review can expand without inventing an avoidance',()=>{
 const p=journal();
 for(const i of p.record.items)i.days=i.days.filter(x=>x<Date.UTC(2026,11,22)/86400000);
 assert.match(p.ask('review mistake clusters over the last 7 days'),/0 days with at least two/);
 assert.match(p.ask('use the last 28 days'),/2 days with at least two/);
});
