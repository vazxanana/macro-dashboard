import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import tasks from '../assets/pet-tasks.js';
import coaches from '../assets/saturn-coach.js';

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const route=Function('q','brain','coach','coachContext','session','habitChartContext','lastDesk',
 source.slice(source.indexOf('let focus=brain?.respond'),source.indexOf('if(mine&&/^Private mistake review'))+'return focus;');
function setup(u){
 const map=new Map(),store=()=>({getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
 const open=()=>{
  const brain=u==='owner'?tasks.brain(u,store,store,Date.now):null;
  const coach=coaches.create({u,store,other:brain?()=>[]:undefined});
  return q=>{coach.heard(q);return route(q,brain,coach,()=>({}))?.text;};
 };
 const ask=open();
 ask('I want to wait for confirmation');assert.match(ask('yes'),/Kept as a goal/);
 return {ask,open};
}
for(const u of ['member','owner']){
 test(u+' coach goal is visible and addressable after reopening',()=>{
  const {ask,open}=setup(u);
  assert.match(ask('what are my goals'),/wait for confirmation/);
  assert.match(ask('please rename my goal 1 to Journal twice'),/to “Journal twice”/);
  assert.match(open()('show goals'),/Journal twice/);
  assert.match(ask('forget my goal 1'),/Forgotten/);
  assert.doesNotMatch(open()('show goals'),/Journal twice/);
 });
 test(u+' coach bulk removal needs confirmation even for one goal',()=>{
  const {ask,open}=setup(u);
  assert.match(ask('please forget all my goals'),/yes/);
  ask('no');assert.match(open()('show goals'),/wait for confirmation/);
  ask('forget my goals');open()('rename goal 1 to Changed title');
  assert.match(ask('yes'),/Nothing was removed/);
  ask('forget my goals');assert.match(ask('yes'),/Forgotten/);
  assert.doesNotMatch(open()('show goals'),/Changed title/);
 });
}
test('owner older goals have precedence even for an invalid index',()=>{
 const {ask,open}=setup('owner');
 ask('my goal is Reduce FOMO');ask('forget my goal 2');
 assert.match(ask('show goals'),/Reduce FOMO/);
 ask('forget my goal 1');assert.match(open()('show goals'),/wait for confirmation/);
});
test('goal commands never remove a non-goal or treat questions as consent',()=>{
 const {ask}=setup('member');
 ask('I keep chasing entries');ask('yes');
 assert.match(ask('forget my goal 2'),/does not refer/);
 assert.match(ask('forget all my goals?'),/Nothing removed/);
 assert.match(ask('show goals'),/wait for confirmation/);
 assert.match(ask('what are my mistakes'),/chasing entries/);
});
