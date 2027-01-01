import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
function coach(){
 let time=new Date(2026,10,10,12).getTime();
 const data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 const open=()=>T.brain('owner',store,store,()=>time);
 const b=open(),ask=q=>{const out=b.respond(q);assert.equal(out?.private,true,q);return out.text;};
 return {ask,open,b,advance:(minutes=1440)=>time+=minutes*60000};
}
function setup(){
 const f=coach();
 f.ask('add goal Review Trades');
 f.ask('set deadline for goal 1 2026-11-20');
 f.ask('next step for goal 1 Read journal');
 f.ask('discuss goal 1');
 return f;
}
test('correction recalculates from saved date and preserves next step',()=>{
 const {ask}=setup();
 assert.match(ask('move that deadline back a week'),/Review Trades.*2026-11-20 → 2026-11-27/);
 assert.match(ask('actually, make it two days instead'),/2026-11-20 → 2026-11-22/);
 assert.match(ask('confirm deadline change'),/due 2026-11-22.*Read journal/);
 assert.match(ask('confirm deadline change'),/No current/);
});
test('an earlier revision keeps direction and can be cancelled',()=>{
 const {ask}=setup();
 assert.match(ask('bring its deadline forward by three days'),/2026-11-17/);
 assert.match(ask('I meant one week'),/2026-11-13/);
 assert.match(ask('cancel'),/cancelled/);
 assert.match(ask('move goal 1 deadline to tomorrow'),/2026-11-20 → 2026-11-11/);
});
test('missing deadline needs an anchor or explicit date',()=>{
 const {ask}=coach();
 ask('add goal Daily reading');
 assert.match(ask('extend its deadline by a week'),/no deadline/);
 assert.match(ask('move the deadline for goal 1 to today'),/2026-11-10/);
 assert.match(ask('confirm deadline change'),/due 2026-11-10/);
});
test('reordered goals cannot silently redirect a confirmation',()=>{
 const {ask,open}=setup();
 ask('extend goal 1 deadline by 7 days');
 const b=open();
 b.respond('add goal Different');
 b.respond('prioritize goal 2');
 assert.match(ask('confirm deadline change'),/No current/);
 assert.match(ask('move goal 2 deadline to tomorrow'),/Review Trades.*2026-11-20/);
});
test('correction does not restart the clock',()=>{
 const {ask,advance}=setup();
 ask('move its deadline two days later');
 advance(1);
 ask('no, tomorrow');
 advance(1);
 assert.match(ask('confirm deadline change'),/No current/);
});
test('reject invalid requests and stale subjects',()=>{
 const {ask,advance}=setup();
 for(const s of ['to 2027-02-29','to 2026-11-09','to tomorrow?','back a week earlier']){
  assert.match(ask('move goal 1 deadline '+s),/nothing saved|one direction/i);
  assert.match(ask('confirm deadline change'),/No current/);
 }
 advance(15);
 assert.match(ask('move its deadline to tomorrow'),/Choose a goal/);
});
