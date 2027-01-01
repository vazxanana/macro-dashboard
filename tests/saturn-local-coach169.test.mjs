import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-coach.js';

function fixture(){
 let now=1000,writes=0,broken=false;
 const saved={focus:3,items:['Check London open','Watch London volume','Review London levels','Record London range','Missed London close','Avoid London or London','Londoner only'].map((text,i)=>({
  text,id:i+1,kind:i===4?'mistake':i%2?'habit':'goal',at:0,days:[0],kept:[],muted:true
 }))};
 const c=C.create({u:'private',now:()=>now,store:()=>({getItem:()=>JSON.stringify(saved),setItem:(k,v)=>{
  if(broken)throw Error('quota');writes++;Object.assign(saved,JSON.parse(v));
 }})});
 const ask=q=>{c.heard(q);const r=c.practiceFollowup(q)||c.turn(q);assert.equal(r?.private,true,q);return r.text;};
 const teach=()=>{
  ask('change number 1 to Check Tokyo open');
  assert.match(ask('change number 2 to Watch Tokyo volume'),/preview matching wording/);
 };
 return {ask,teach,saved,c,writes:()=>writes,expire:()=>now+=120000,block:v=>broken=v};
}
test('explicit edits on two separate lines suggest exact matching goals or habits only',()=>{
 const p=fixture();p.teach();
 assert.match(p.ask('why this wording'),/London.*Tokyo.*2 separate lines/);
 const view=p.ask('preview matching wording');
 assert.match(view,/3\. .*Review Tokyo levels.*4\. .*Record Tokyo range/s);
 assert.doesNotMatch(view,/Missed|Avoid|Londoner/);
 p.ask('apply reviewed wording？');
 assert.equal(p.writes(),2);
 p.ask('exclude line 4 from wording');p.ask('apply reviewed wording');
 assert.equal(p.saved.items[2].text,'Review Tokyo levels');
 assert.equal(p.saved.items[3].text,'Record London range');
 assert.equal(p.saved.focus,3);assert.deepEqual(p.saved.items[2].days,[0]);assert.equal(p.saved.items[2].muted,true);
});
test('group history reverses in one step and branches on a new edit',()=>{
 const p=fixture();p.teach();p.ask('preview matching wording');p.ask('apply reviewed wording');
 p.ask('undo wording change');
 assert.equal(p.saved.items[2].text,'Review London levels');
 assert.equal(p.saved.items[3].text,'Record London range');
 p.ask('redo wording change');assert.equal(p.saved.items[3].text,'Record Tokyo range');
 p.ask('undo wording change');p.ask('change number 3 to Journal range');
 assert.match(p.ask('redo wording change'),/No matching/);
 assert.equal(p.saved.items[2].text,'Journal range');
});
test('unrelated turns, replacement, expiration and release disarm changes',()=>{
 for(const change of [p=>p.ask('show goals'),p=>p.saved.items[1].text='updated elsewhere',p=>p.expire(),p=>p.c.release()]){
  const p=fixture();p.teach();p.ask('preview goal wording');change(p);
  p.ask('apply reviewed wording');assert.equal(p.writes(),2);
 }
});
test('failed writes do not advance history and duplicate targets do not apply',()=>{
 const p=fixture();p.teach();p.ask('preview habit wording');p.block(true);
 assert.match(p.ask('apply reviewed wording'),/couldn’t save/);
 p.block(false);p.ask('apply reviewed wording');assert.equal(p.saved.items[3].text,'Record Tokyo range');
 const q=fixture();q.saved.items[6].text='Review Tokyo levels';q.teach();q.ask('preview matching wording');
 assert.match(q.ask('apply reviewed wording'),/duplicate/);assert.equal(q.writes(),2);
});
