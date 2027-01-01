import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const preview='preview prevention card 1 for mistake 1',save='save prevention card link';
const explain='explain mistake reminders for goal 1',review='review learning reminder';
function fixture(link=true){
 let now=new Date(2026,11,10,12).getTime();
 const data=new Map(),store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 function open(){
  const brain=T.brain('member',store,store,()=>now);
  return {ask:q=>{const r=brain.respond(q);if(r)assert.equal(r.private,true,q);return r?.text;},recap:()=>brain.recap(true)};
 }
 const {ask,recap}=open();
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','enable mistake practice','enable learning reminders','my goal is Review notes','my goal is Track ideas'])ask(q);
 for(const [id,day] of [[1,10],[2,15]]){
  now=new Date(2026,11,day,12).getTime();
  ask('log mistake Rush');
  ask('preview link mistake '+id+' to goal 1');
  assert.match(ask('apply mistake link'),/Saved/);
 }
 now=new Date(2026,11,16,12).getTime();
 for(const q of ['enable mistake reminders for goal 1','remember about me Read checklist','preview recall memory 1 for goal 1 cue Secret cue?','save recall card','enable recall invitations'])ask(q);
 if(link){assert.match(ask(preview),/Secret cue/);assert.match(ask(save),/linked/);}
 return {ask,recap,open};
}
const privateDetails=/Secret cue|Read checklist|Rush|Review notes|2026-12-10/;
for(const [stop,restore] of [
 ['rename goal 1 Temporary','rename goal 1 Review notes'],
 ['disable recall invitations','enable recall invitations'],
 ['pause learning reminders','resume learning reminders'],
 ['pause mistake reminders for goal 1','resume mistake reminders for goal 1'],
 ['pause coaching for goal 1','resume coaching for goal 1'],
 ['set learning reminders to mistakes','set learning reminders to both'],
 ['hold coaching source 1','release coaching source 1'],
 ['pause recall card 1','resume recall card 1']
]){
 test('old invitations stay retired after another tab reverses '+stop,()=>{
  const {ask,open,recap}=fixture(),other=open();
  assert.match(recap(),/private learning reminder/i);
  assert.match(ask(review),/Secret cue/);
  assert.ok(other.ask(stop));assert.ok(other.ask(restore));
  assert.doesNotMatch(ask(review),privateDetails);
  assert.doesNotMatch(ask('show reminder sources'),privateDetails);
 });
}
test('consent withdrawal cancels staged exclusions without modifying the journal',()=>{
 const {ask,open,recap}=fixture(),other=open();
 recap();ask(review);
 assert.match(ask('ignore reminder date 2026-12-10'),/exclude/i);
 other.ask('disable recall invitations');other.ask('enable recall invitations');
 assert.doesNotMatch(ask('apply reminder correction'),/Excluded|Secret cue|Rush/);
 assert.match(ask('show goal link for mistake 1'),/Review notes/);
});
test('pending link approval does not outlive withdrawn and restored permission',()=>{
 const {ask,open}=fixture(false),other=open();
 assert.match(ask(preview),/Secret cue/);
 other.ask('disable recall invitations');other.ask('enable recall invitations');
 assert.match(ask(save),/expired|changed/);
 assert.doesNotMatch(ask(explain),/Secret cue/);
 assert.match(ask(preview),/Secret cue/);
 assert.match(ask(save),/linked/);
});
test('a partial replacement request clears the old link selection',()=>{
 const {ask}=fixture(false);
 ask(preview);ask('preview prevention card 2 for mistake');
 assert.match(ask(save),/expired/);
});
test('same-name replacement cannot revive an earlier cue or source',()=>{
 const {ask,open,recap}=fixture(),other=open();
 recap();other.ask('forget goals');other.ask('confirm forget all my goals');other.ask('add goal Review notes');
 other.ask('enable mistake reminders for goal 1');
 assert.doesNotMatch(ask(review),privateDetails);
 assert.doesNotMatch(ask(explain),/Secret cue|Read checklist|Rush/);
 assert.match(ask('forget prevention card link 1'),/No prevention link/);
});
test('renaming carries authored links but requires a fresh invitation',()=>{
 const {ask,open}=fixture();
 assert.match(ask('rename goal 1 Journal'),/Journal/);
 const reply=open().ask(explain);
 assert.match(reply,/Journal.*Secret cue/);
 assert.doesNotMatch(reply,/Read checklist|Review notes/);
});
test('unrelated progress does not revoke a legitimate pending reminder',()=>{
 const {ask,open,recap}=fixture();
 recap();open().ask('worked on goal 2');
 assert.match(ask(review),/Secret cue/);
});
