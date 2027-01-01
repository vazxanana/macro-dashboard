import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(start=new Date(2026,11,18,12).getTime()){
 let now=start;
 const d=Date.UTC(2026,11,18)/86400000;
 const record={items:[{kind:'mistake',id:8,text:'chasing entries',at:d-14,days:[d],kept:[d-1],works:'review the checklist'}]};
 const c=Coach.create({u:'practice',now:()=>now,store:()=>( {
  getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('reflection must not write memory')
 })});
 function ask(q){
  const routed=c.ownsPractice(q);
  c.heard(q);
  const response=routed?c.practiceFollowup(q):c.turn(q);
  return response?.text||'';
 }
 ask('practice plan for mistake 1');
 ask('walk me through it');
 const second=ask('next question');
 assert.match(second,/Reflection 2 of 3/);
 assert.match(ask('pause reflection'),/paused at question 2/);
 return {record,c,ask,second,tick:ms=>now+=ms};
}
test('pause returns navigation to the page and explicit resume recalls the same prompt',()=>{
 const {c,ask,second}=fixture();
 for(const command of ['next','continue','go back','repeat'])assert.equal(c.ownsPractice(command),false);
 c.heard('show gold on a four hour chart');
 assert.equal(c.ownsPractice('resume my reflection'),true);
 assert.equal(ask('resume my reflection'),second);
 assert.equal(ask('resume reflection'),second);
 assert.match(ask('next question'),/Reflection 3 of 3/);
});
test('status and a second pause never extend the initial two minute deadline',()=>{
 const {ask,tick}=fixture();
 tick(90000);
 assert.match(ask('where did I leave off in my reflection?'),/question 2.*30 seconds/);
 ask('resume reflection');
 ask('pause reflection');
 tick(30000);
 assert.match(ask('resume reflection'),/changed or expired/);
 assert.match(ask('resume reflection'),/no paused reflection/);
});
test('discard, conversation release or a new exercise retires the earlier bookmark',()=>{
 for(const mode of ['discard','release','new']){
  const {c,ask}=fixture();
  if(mode==='discard')assert.match(ask('discard reflection'),/Discarded/);
  if(mode==='release')c.release();
  if(mode==='new')ask('practice plan for mistake 1');
  assert.match(ask('resume reflection'),/no paused reflection/);
 }
});
test('changed tactic, report correction or paused memory withholds the original question',()=>{
 for(const mode of ['tactic','report','paused']){
  const {record,ask}=fixture();
  if(mode==='tactic')record.items[0].works='new cue';
  if(mode==='report')record.items[0].days=[];
  if(mode==='paused')record.paused=true;
  const text=ask('resume reflection');
  assert.match(text,/changed or expired|memory is paused/);
  assert.doesNotMatch(text,/chasing|checklist|new cue/);
  record.paused=false;
  assert.match(ask('resume reflection'),/no paused reflection/);
 }
});
test('midnight and clock rollback invalidate a parked reflection',()=>{
 for(const ms of [10000,-1]){
  const {ask,tick}=fixture(new Date(2026,11,18,23,59,55).getTime());
  tick(ms);
  assert.match(ask('resume reflection'),/changed or expired/);
 }
});
