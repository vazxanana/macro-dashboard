import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const apply='apply goal correction',undo='undo goal correction',preview='preview rename goal 1 to Review later';
function setup(){
 let now=new Date(2026,11,20,12).getTime();
 const data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 function open(){
  const b=tasks.brain('member',store,store,()=>now);
  return q=>b.respond(q)?.text;
 }
 const ask=open();
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','add goal Review notes'])ask(q);
 return {ask,open,advance:ms=>now+=ms};
}

for(const replacement of ['preview rename goal','preview move mistake 2 to date','preview move mistake two to date 2026-12-10']){
 test('incomplete correction retires old rename approval — '+replacement,()=>{
  const {ask,open}=setup();
  assert.match(ask(preview),/apply goal correction/);
  ask(replacement);
  assert.match(ask(apply),/No unchanged/);
  assert.equal(open()('show goals'),'1. Review notes');
 });
}
test('incomplete rename also retires a pending mistake date correction',()=>{
 const {ask,open}=setup();
 ask('log mistake Rush');
 ask('preview link mistake 1 to goal 1');
 assert.match(ask('apply mistake link'),/Saved/);
 assert.match(ask('preview move mistake 1 to date 2026-12-19'),/Projected/);
 ask('preview rename goal');
 assert.match(ask(apply),/No unchanged/);
 assert.match(open()('show goal link for mistake 1'),/2026-12-20.*Review notes/);
});
test('an abandoned new draft preserves undo for the last applied rename',()=>{
 const {ask,open}=setup();
 ask(preview);
 assert.match(ask(apply),/Correction saved/);
 assert.match(ask('which goal are we discussing'),/Review later/);
 ask('preview rename goal 1 to Third title');
 ask('preview move mistake 1 to date');
 assert.match(ask(undo),/restored/);
 assert.match(ask('which goal are we discussing'),/Review notes/);
 assert.match(ask(apply),/No unchanged/);
 assert.match(ask(undo),/No unchanged/);
 assert.equal(open()('show goals'),'1. Review notes');
});
for(const pending of [apply,undo]){
 test('concurrent rename round trip blocks stale '+pending,()=>{
  const {ask,open}=setup(),other=open();
  ask(preview);
  if(pending===undo)assert.match(ask(apply),/Correction saved/);
  const title=pending===apply?'Review notes':'Review later';
  assert.match(other('rename goal 1 Temporary'),/Temporary/);
  assert.ok(other('rename goal 1 '+title).includes(title));
  assert.match(ask(pending),/No unchanged/);
  assert.equal(open()('show goals'),'1. '+title);
 });
}
test('undo expires from the time of application, independently of preview age',()=>{
 const {ask,advance,open}=setup();
 ask(preview);advance(119000);
 assert.match(ask(apply),/Correction saved/);
 advance(120000);
 assert.match(ask(undo),/No unchanged/);
 assert.equal(open()('show goals'),'1. Review later');
});
