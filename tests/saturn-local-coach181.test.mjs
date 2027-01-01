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
const drill='plan a two minute drill for both mistakes';
test('build a timed drill with cues and evidence without recording a result',()=>{
 const {ask}=fixture();ask(start);
 assert.match(ask(drill),/120 seconds.*40s.*Pause before review.*Contrast.*40s.*40s.*same day/s);
 assert.match(ask('why this order'),/first 3, second 3.*Tied counts/s);
 assert.match(ask('walk me through it'),/Step 1 of 3.*Rush the review/s);
 assert.match(ask('next drill step'),/Step 2 of 3.*Skip the checklist/s);
 assert.match(ask('next drill step'),/Step 3 of 3.*observable sign/s);
 assert.match(ask('next drill step'),/final step/);
 assert.match(ask('previous drill step'),/Step 2 of 3/);
});
test('preserve the selected step on a preview, undo or invalid change',()=>{
 const {ask}=fixture();ask(start);ask(drill);ask('next drill step');
 assert.match(ask('what if i have 61 seconds'),/Preview only.*21s.*20s.*20s/s);
 assert.match(ask('repeat this step'),/120 seconds.*Step 2 of 3/s);
 assert.match(ask('make it 5 seconds'),/Choose 30 seconds/);
 ask('focus on the second mistake');
 assert.match(ask('walk me through it'),/Step 1 of 2.*Skip the checklist/s);
 assert.match(ask('undo drill change'),/120 seconds/);
 assert.match(ask('repeat this step'),/Step 2 of 3/);
 assert.match(ask('swap the cues'),/1\. 40s • “Skip/);
 assert.match(ask('restore the original drill'),/1\. 40s • “Rush/);
});
test('invalidate modified or paused evidence and align the goal check with the chosen offset',()=>{
 const p=fixture();p.ask(start);p.ask('compare next day outcomes');
 assert.match(p.ask(drill),/check the next day/);
 p.items[1].works='Different cue';
 assert.match(p.ask('next drill step'),/out of date/);
 const b=fixture();b.ask(start);b.ask(drill);b.data.paused=true;
 assert.match(b.ask('repeat this step'),/paused/);
 const c=fixture();c.ask(start);c.ask(drill);c.advance(600000);
 assert.match(c.ask('reverse the drill'),/out of date/);
});
