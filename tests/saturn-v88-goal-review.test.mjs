import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const preview='preview recovery for goal 1 for 15 minutes within 60 minutes';
const apply='apply goal recovery',undo='undo goal recovery',why='show recovery evidence';
function page(){
 let now=new Date(2026,11,9,12).getTime(),writes=0;
 const data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>{writes++;data.set(k,v)},removeItem:k=>data.delete(k)});
 function open(){
  const b=T.brain('member',store,store,()=>now);
  return q=>{const r=b.respond(q);assert.equal(r?.private,true,q);return r.text;};
 }
 const ask=open();
 for(const q of ['learn my habits','enable goal coaching','my goal is Review notes','next step for goal 1 Read chapter','set deadline for goal 1 2026-12-10','worked on goal 1'])ask(q);
 now=new Date(2026,11,16,12).getTime();
 return {ask,open,writes:()=>writes};
}
const tomorrow='move recovery to tomorrow';
function reserve(ask){
 assert.match(ask(preview),/Read chapter/);
 assert.match(ask(tomorrow),/Reserve for 2026-12-17/);
 assert.match(ask(apply),/Reserved 2026-12-17/);
}

test('undo cannot delete an identical reservation replaced by another session',()=>{
 const {ask,open,writes}=page(),other=open();
 reserve(ask);
 assert.match(other('cancel recovery for goal 1'),/cancelled/);
 reserve(other);
 const before=writes();
 assert.match(ask(undo),/No unchanged/);
 assert.equal(writes(),before);
 assert.match(open()('review goal recovery'),/Reserved for 2026-12-17/);
 assert.match(other(undo),/undone/);
});

test('apply from another session wins once, even when both previews use identical custom steps',()=>{
 const {ask,open,writes}=page(),other=open();
 for(const user of [ask,other]){
  user(preview);user('change recovery step to Read Page A');
 }
 const before=writes();
 assert.match(ask(apply),/Added/);
 assert.equal(writes(),before+1);
 assert.doesNotMatch(other(apply),/Added|Reserved/);
 assert.doesNotMatch(ask(apply),/Added|Reserved/);
 assert.equal(writes(),before+1);
});

test('another session applying then undoing does not resurrect an earlier pending preview',()=>{
 const {ask,open,writes}=page(),other=open();
 ask(preview);other(preview);other(apply);other(undo);
 const before=writes();
 assert.doesNotMatch(ask(why),/Review notes|2026-12-09/);
 assert.doesNotMatch(ask(apply),/Added|Reserved/);
 assert.equal(writes(),before);
});

for(const q of ['preview recovery for goal','preview recovery for goal two for ten minutes','preview recovery for goal 1 for 5 minutes within']){
 test('incomplete replacement cannot silently apply an older step — '+q,()=>{
  const {ask,writes}=page();
  ask(preview);ask('change recovery step to Private notes');
  const before=writes();
  assert.match(ask(q),/Choose a goal/);
  assert.doesNotMatch(ask(why),/Private notes|Review notes/);
  assert.match(ask(apply),/Preview a recovery/);
  assert.equal(writes(),before);
 });
}

for(const changes of [
 ['pause learning','resume learning'],
 ['forget plan history'],
 ['rename goal 1 Temporary','rename goal 1 Review notes'],
 ['exclude week of 2026-12-07 in retrospective for goal 1'],
 ['plan today Unrelated']
]){
 test('changed evidence retires a private preview — '+changes[0],()=>{
  const {ask,open,writes}=page(),other=open();
  ask(preview);ask('change recovery step to Private notes');
  for(const q of changes)other(q);
  const before=writes();
  assert.doesNotMatch(ask(why),/Private notes|Review notes|2026-12-09/);
  assert.doesNotMatch(ask(apply),/Added|Reserved/);
  assert.equal(writes(),before);
  assert.match(ask(preview),/Read chapter/);
 });
}
