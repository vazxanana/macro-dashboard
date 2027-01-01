import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(start=new Date(2026,11,18,12).getTime()){
 let now=start,reads=0,writes=0,broken=false;
 const day=Date.UTC(2026,11,18)/86400000;
 const record={items:[{kind:'mistake',id:8,text:'chasing entries',at:day-12,days:[day],kept:[day-1],works:'review the checklist'}]};
 const c=Coach.create({u:'practice',now:()=>now,store:()=>({
  getItem(){reads++;if(broken)throw Error('storage unavailable');return JSON.stringify(record);},
  setItem(){writes++;},removeItem(){writes++;}
 })});
 const ask=q=>{c.heard(q);return (c.practiceFollowup(q)||c.turn(q))?.text;};
 function pause(){
  ask('practice plan for mistake 1');
  ask('walk me through it');
  ask('next question');
  ask('pause reflection');
 }
 return {record,c,ask,pause,reads:()=>reads,writes:()=>writes,tick:ms=>now+=ms,breakStore:()=>broken=true};
}
test('no inventory read without a paused reflection',()=>{
 const f=fixture();
 assert.equal(f.c.pausedReview(),null);
 assert.equal(f.reads(),0);
 f.ask('practice plan for mistake 1');
 f.ask('walk me through it');
 assert.equal(f.c.pausedReview(),null);
});
test('opaque cursor survives status checks without disclosing or modifying reports',()=>{
 const f=fixture();
 f.pause();
 const one=f.c.pausedReview();
 assert.deepEqual(Object.keys(one).sort(),['remainingMs','token']);
 assert.equal(typeof one.token,'object');
 assert.deepEqual(Reflect.ownKeys(one.token),[]);
 assert.equal(Object.isFrozen(one.token),true);
 assert.equal(one.remainingMs,120000);
 f.tick(3500);
 f.ask('where did I leave off in my reflection?');
 const two=f.c.pausedReview();
 assert.equal(two.token,one.token);
 assert.equal(two.remainingMs,116500);
 assert.match(f.ask('resume reflection'),/Reflection 2 of 3/);
 assert.equal(f.c.pausedReview(),null);
 f.ask('pause reflection');
 const three=f.c.pausedReview();
 assert.notEqual(three.token,one.token);
 assert.equal(three.remainingMs,116500);
 assert.equal(f.writes(),0);
});
test('changed reports, tactics, memory pause and inaccessible evidence are hidden',()=>{
 for(const invalidate of [
  f=>f.record.items[0].days=[],
  f=>f.record.items[0].works='different tactic',
  f=>f.record.paused=true,
  f=>f.record.items=[],
  f=>f.breakStore(),
  f=>f.ask('discard reflection'),
  f=>f.c.release()
 ]){
  const f=fixture();
  f.pause();
  invalidate(f);
  assert.equal(f.c.pausedReview(),null);
  assert.equal(f.writes(),0);
 }
});
test('no extra time after a detour, a clock rollback or a day change',()=>{
 for(const elapsed of [120000,-1,5000]){
  const f=fixture(elapsed===5000?new Date(2026,11,18,23,59,55).getTime():undefined);
  f.pause();
  f.c.heard('show gold');
  assert.ok(f.c.pausedReview());
  f.tick(elapsed);
  assert.equal(f.c.pausedReview(),null);
 }
});
