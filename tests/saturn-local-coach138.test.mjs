import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,18)/86400000;
 let now=new Date(2026,11,18,12).getTime(),writes=0;
 let record={items:[
  {kind:'goal',id:7,text:'review the journal',at:d-10,days:[d-8],kept:[d-3]},
  {kind:'mistake',id:8,text:'chasing entries',at:d-14,days:[d-5],kept:[d-3],works:'review the checklist'}
 ]};
 const c=Coach.create({u:'practice',now:()=>now,store:()=>({
  getItem:()=>JSON.stringify(record),setItem:(_,v)=>{record=JSON.parse(v);writes++;}
 })});
 return {d,c,get record(){return record;},get row(){return record.items[1];},get writes(){return writes;},
  tick:ms=>now+=ms,ask(q){c.heard(q);return c.turn(q)?.text||'';}};
}

test('a correction directs the drill to the actual report date and outcome',()=>{
 const f=fixture();
 f.ask('I chased today');
 f.ask('I chased yesterday');
 f.ask('Actually I did not chase');
 assert.match(f.ask('What should I do next?'),/avoiding it on 17 Dec.*Did your saved tactic help.*review the checklist/s);
 const dates=f.ask('How do you know?');
 assert.match(dates,/Last 7 days.*reported — 18 Dec, 13 Dec.*Avoided — 17 Dec, 15 Dec/s);
 assert.equal(f.writes,3);
});
test('without a tactic compare an earlier clear success, never a conflicting day',()=>{
 const f=fixture();
 delete f.row.works;
 f.row.days.push(f.d-1,f.d);
 f.row.kept.push(f.d-1);
 assert.match(f.ask('practice plan for mistake 2'),/a slip on 18 Dec.*Compare it with 15 Dec/s);
 assert.match(f.ask('how do you know'),/Excluded conflicting reports — 17 Dec/);
 assert.equal(f.writes,0);
});
test('an unresolved latest date prompts reconciliation and a missing history prompts observation',()=>{
 const f=fixture();
 f.row.kept.push(f.d-5);
 f.row.days.push(f.d);
 f.row.kept.push(f.d);
 assert.match(f.ask('next step for mistake 2'),/both outcomes on 18 Dec/);
 f.row.at=f.d-1; f.row.days=[]; f.row.kept=[];
 assert.match(f.ask('next step for mistake 2'),/No clear report/);
 assert.equal(f.writes,0);
});
test('numbered choices stay within the reviewed list and cannot extend expiry',()=>{
 const f=fixture();
 f.record.items.push({id:9,kind:'goal',text:'review notes',at:f.d,days:[],kept:[]});
 f.ask('show my goals');
 assert.doesNotMatch(f.ask('give me one next step'),/chasing entries/);
 assert.match(f.ask('2'),/Which item/);
 f.tick(120000);
 assert.match(f.ask('goal 3'),/expired/);
 assert.equal(f.writes,0);
});
test('stored tactic changes and memory pause invalidate follow-ups',()=>{
 for(const change of [f=>f.row.works='private replacement',f=>f.record.paused=true]){
  const f=fixture();
  f.ask('show my mistakes');
  change(f);
  const answer=f.ask('what should i do next');
  assert.match(answer,/changed|paused/);
  assert.doesNotMatch(answer,/private replacement|chasing entries/);
  assert.equal(f.writes,0);
 }
});
test('coaching ranks and progress exclude dates before tracking and conflicts',()=>{
 const f=fixture();
 f.record.items[0].days=[f.d-1];
 f.row.at=f.d-1;
 f.row.days=[f.d-6,f.d-5,f.d-4,f.d];
 f.row.kept=[f.d];
 assert.match(f.ask('coach me'),/review the journal/);
 assert.match(f.ask('give me a practice drill'),/missing the goal on 17 Dec/);
 assert.match(f.ask('my progress'),/chasing entries.*happened 0 against 0, held 0 against 0.*conflicting days excluded — 1/);
 assert.equal(f.writes,0);
});
test('a market-specific reminder stays on the named market and offers a grounded follow-up',()=>{
 const f=fixture();
 f.record.focus=8;
 f.row.text='chasing entries on gold';
 f.row.days.push(f.d-1);
 assert.equal(f.c.suggest({market:'nas100',session:{n:0}}),'');
 assert.match(f.c.suggest({market:'xau',session:{n:0}}),/chasing entries on gold/);
 assert.match(f.ask('what can i practice next time'),/Rehearse.*review the checklist/);
 assert.equal(f.writes,1);
});
