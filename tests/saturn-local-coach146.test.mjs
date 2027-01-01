import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,20)/86400000;
 let t=new Date(2026,11,20,12).getTime();
 const goal=(id,text,kept,days,works)=>({kind:'goal',id,text,at:d-8,works,
  kept:kept.map(x=>d-x),days:days.map(x=>d-x)});
 const record={items:[
  goal(3,'wait for confirmation',[0,1,3,4,7,7],[2,3,6,8],'check the list'),
  goal(8,'review my notes',[1,2,3],[0,4,6,7,8],'open my notebook')
 ]};
 const c=Coach.create({u:'alice',now:()=>t,store:()=>({
  getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('read only')
 })});
 const ask=q=>{c.heard(q);return (c.practiceFollowup(q)||c.turn(q))?.text||'';};
 return {ask,c,record,advance:ms=>t+=ms};
}
const open='compare goals 1 and 2';
test('split and excluded dates use both saved windows and explicit reports',()=>{
 const {ask,c}=fixture();
 ask(open);
 assert.equal(c.ownsPractice('when did my goals diverge?'),true);
 assert.match(ask('when did my goals diverge?'),/Only the first held — 20 Dec, 16 Dec, 13 Dec.*Only the second held — 18 Dec/s);
 const gaps=ask('which days were excluded?');
 assert.match(gaps,/Conflicting reports — 17 Dec.*Incomplete reports — 15 Dec/s);
 assert.doesNotMatch(gaps,/11 Dec/);
});
test('following days keep distinct denominators for splits and joint misses',()=>{
 const {ask}=fixture();ask(open);
 assert.match(ask('what happened after a split?'),/1 of 2.*18 Dec → 19 Dec.*13 Dec → 14 Dec.*16 Dec → 17 Dec.*no following day yet/s);
 assert.match(ask('what happened after I missed both?'),/0 of 1.*First only — 12 Dec → 13 Dec.*Incomplete — 14 Dec → 15 Dec/s);
 assert.match(ask('did I meet both goals the next day?'),/After both goals were missed/);
});
test('rehearsal uses actual contrasting days and the selected cue',()=>{
 const {ask}=fixture();ask(open);
 assert.match(ask('practise both goals'),/19 Dec.*20 Dec.*check the list.*open my notebook.*No report was added/s);
 const one=ask('rehearse the first goal');
 assert.match(one,/19 Dec.*18 Dec.*only the second held.*check the list/s);
 assert.doesNotMatch(one,/open my notebook/);
});
test('evidence changes, pause, expiry and release retire the selection',()=>{
 for(const which of ['edit','pause','timeout','release']){
  const {ask,c,advance,record}=fixture();ask(open);
  if(which==='edit')record.items[0].kept=[];
  if(which==='pause')record.paused=true;
  if(which==='timeout')advance(600000);
  if(which==='release')c.release();
  assert.doesNotMatch(ask('practise both goals'),/check the list|open my notebook|19 Dec/);
 }
});
