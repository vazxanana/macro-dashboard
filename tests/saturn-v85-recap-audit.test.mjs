import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const recap='weekly recap for goal 1',dates='show recap dates',compare='compare recap weeks',next='what next for this recap';
function page(){
 let now=new Date(2026,11,14,12).getTime();
 const data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 function open(){
  const b=T.brain('member',store,store,()=>now);
  return q=>{
   const result=b.respond(q);
   assert.equal(result?.private,true,q);
   return result.text;
  };
 }
 const ask=open();
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','enable mistake practice','enable learning reminders','my goal is Review notes','my goal is Track ideas','log mistake Rush','preview link mistake 1 to goal 1','apply mistake link','worked on goal 1'])ask(q);
 now=new Date(2026,11,16,12).getTime();
 return {ask,open};
}
test('spoken switch redirects the private recap and its date drilldown',()=>{
 const {ask}=page();
 assert.match(ask(recap),/Review notes/);
 assert.match(ask('weekly recap for goal two'),/Goal 2 • Track ideas/);
 for(const q of [dates,compare,next,'explain recap date 2026-12-14']){
  const text=ask(q);
  assert.match(text,/Track ideas/);
  assert.doesNotMatch(text,/Review notes|Rush|preview unlink mistake/);
 }
});

for(const q of ['weekly recap for goal','show weekly recap for goal three','weekly recap for goal 2 or 1','discuss goal 2','leave goal discussion']){
 test('retire previous recap after '+q,()=>{
  const {ask}=page();
  ask(recap);
  assert.doesNotMatch(ask(q),/Review notes|Rush/);
  for(const command of [dates,compare,next,'explain recap date 2026-12-14']){
   assert.match(ask(command),/^Open /);
  }
 });
}
test('another session replacing the same goal name retires prior recap context',()=>{
 const {ask,open}=page(),other=open();
 ask(recap);
 assert.match(other('forget goals'),/confirm forget all my goals/);
 assert.match(other('confirm forget all my goals'),/cleared/);
 other('add goal Review notes');
 other('worked on goal 1');
 assert.match(ask(dates),/^Open /);
 assert.match(ask(recap),/Progress • 1 day • 2026-12-16/);
 assert.doesNotMatch(ask(dates),/Rush|2026-12-14 — progress logged/);
});

for(const q of ['skip practice today','hide practice for mistake 1','disable mistake goal links']){
 test('another session changes visibility without hiding legitimate progress — '+q,()=>{
  const {ask,open}=page();
  ask(recap);
  assert.match(ask(dates),/Rush/);
  open()(q);
  for(const command of [dates,compare,next,'explain recap date 2026-12-14']){
   assert.doesNotMatch(ask(command),/Rush|#1|unlink mistake|preview prevention/);
  }
  assert.match(ask(dates),/2026-12-14 — progress logged/);
 });
}

test('date corrections and undo update all visible evidence across sessions',()=>{
 const {ask,open}=page(),other=open();
 ask(recap);
 assert.match(ask(dates),/2026-12-14 — progress logged.*Rush/);
 other('preview move mistake 1 to date 2026-12-09 and move progress');
 assert.match(other('apply goal correction'),/Correction saved/);
 const result=ask(compare);
 for(const heading of ['Progress days','Linked mistake days','Dates with both']){
  assert.ok(result.includes(heading+' • 0 vs 1 (-1)\nThis week • none recorded\nLast week • 2026-12-09'),result);
 }
 assert.match(ask(dates),/2026-12-14 — no visible records/);
 assert.doesNotMatch(ask('explain recap date 2026-12-14'),/unlink mistake/);
 assert.match(other('undo goal correction'),/restored/);
 assert.match(ask(dates),/2026-12-14 — progress logged.*Rush/);
 assert.match(ask(compare),/Dates with both • 1 vs 0/);
});
