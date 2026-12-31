import {test} from 'node:test';
import assert from 'node:assert/strict';
import T from '../assets/pet-tasks.js';

const hint=/private practice reflection is ready/i,show='weekly practice reflection for goal 1';
function session(){
 const data=new Map();
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 let day=14,brain;
 const reload=()=>{brain=T.brain('member',store,store,()=>new Date(2026,11,day,12).getTime());};
 reload();
 const ask=q=>{const r=brain.respond(q);assert.equal(r?.private,true,q);return r.text;};
 for(const q of ['learn my habits','enable goal coaching','enable mistake goal links','enable mistake practice','enable learning reminders','my goal is Review notes','my goal is Track ideas'])brain.respond(q);
 for(const id of [1,2]){
  day=13+id;
  brain.respond('log mistake Rush');
  ask('preview link mistake '+id+' to goal 1');
  assert.match(ask('apply mistake link'),/Saved/);
 }
 day=21;
 ask('enable weekly practice reflections for goal 1');
 return {ask,reload,at:n=>{day=n;},recap:()=>brain.recap(true),preview:()=>brain.recap(true,true)};
}
test('watching only another goal excludes the reflection but preserves manual access',()=>{
 const f=session();
 f.ask('enable mistake reminders for goal 2');f.reload();
 assert.doesNotMatch(f.preview(),hint);
 assert.doesNotMatch(f.recap(),hint);
 assert.match(f.ask(show),/Rush/);
 f.ask('enable mistake reminders for goal 1');
 assert.match(f.recap(),hint);
});
test('the selected goal weekday applies only to automatic reflection delivery',()=>{
 const f=session();
 f.ask('coach goal 1 on Tuesday');
 assert.doesNotMatch(f.preview(),hint);
 assert.match(f.ask(show),/Rush/);
 f.at(22);assert.match(f.recap(),hint);
});
for(const gap of [1,3,7]){
 test('only delivered reflections consume the shared '+gap+' day reminder interval',()=>{
  const f=session();
  f.ask('set learning reminders every '+gap+' days');
  assert.match(f.preview(),hint);
  assert.doesNotMatch(f.ask('why no learning reminder'),/Frequency limit/);
  assert.match(f.recap(),hint);
  f.reload();
  assert.match(f.ask('why no learning reminder'),new RegExp('Frequency limit active until 2026-12-'+(21+gap)));
  assert.doesNotMatch(f.recap(),/private (?:practice reflection|learning reminder) is ready/);
  assert.match(f.ask(show),/Rush/);
  f.at(21+gap);
  assert.doesNotMatch(f.ask('why no learning reminder'),/Frequency limit/);
 });
}
test('a later adjustment cannot be reported as an event in an earlier completed week',()=>{
 const f=session();
 f.at(16);
 f.ask('preview prevention for mistake 2 and goal 1');
 f.ask('set prevention response to Read checklist');
 assert.match(f.ask('accept prevention plan'),/accepted/);
 f.ask('prevention goal 1 missed');
 f.at(21);
 f.ask('prevention goal 1 missed');
 f.ask('preview setback adjustment for goal 1');
 assert.match(f.ask('accept setback adjustment'),/accepted/);
 const week=f.ask(show);
 assert.match(week,/earlier wording is unavailable/i);
 assert.match(week,/missed 1/);
 assert.doesNotMatch(week,/2026-12-22|Pause and complete/);
});
