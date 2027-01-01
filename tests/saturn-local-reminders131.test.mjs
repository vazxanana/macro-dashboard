import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

function rig(){
 let now=new Date(2026,4,5,10).getTime(),same=true;
 const disk=new Map([['ms-acct',JSON.stringify({u:'a'})]]);
 const world={alerts:()=>[],lines:()=>[],events:()=>[],journal:()=>[]};
 const c=P.create({u:'a',now:()=>now,world,desk:{key:k=>k,name:k=>k},
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)})});
 return {c,disk,world,ask:q=>c.heard(q).text,suggest:(opts={})=>c.suggest({market:'xau',sameChart:()=>same,...opts}),
  enableNews:()=>world.events=()=>[{key:'USD|hidden event',at:new Date(now+7200000).toISOString()}],
  move:()=>same=false,advance:ms=>now+=ms};
}
test('an outage and a completed search with no qualifying release are different',async()=>{
 const {ask,world,suggest}=rig();
 world.events=()=>{throw Error('private network data');};
 await suggest();
 assert.match(ask('why no news tips?'),/couldn’t read the release calendar/);
 world.events=()=>[];
 await suggest();
 assert.match(ask("why didn't I get a release remark today?"),/no new matching release/);
 assert.match(ask('what happened to my journal nudges?'),/no recent closed entries/);
 assert.match(ask('why no alert tips?'),/couldn’t verify an active alert/);
});
test('priority explanation does not rerun a check or repeat the selected material',async()=>{
 const {world,suggest,enableNews,ask,disk}=rig();
 enableNews();
 let calls=0;
 world.journal=()=>{calls++;return [];};
 assert.match(await suggest(),/hidden event/);
 const before=[...disk];
 const result=ask('why did you pick a news tip instead of journal?');
 assert.match(result,/selected the release remark.*didn’t check.*midnight/);
 assert.doesNotMatch(result,/hidden event/);
 assert.match(ask('why no price alert remarks?'),/couldn’t verify/);
 assert.deepEqual([...disk],before);
 assert.equal(calls,0);
});
test('lifting only the general pause leaves individual timers and opt outs intact',()=>{
 const {ask}=rig();
 ask('stop journal tips');
 ask('snooze news tips for half an hour');
 ask('stop volunteering');
 assert.match(ask('how do I get news tips back?'),/lift the general remark pause.*10:30.*cancel release snooze/);
 ask('lift the general remark pause');
 assert.match(ask('why no journal tips?'),/resume journal remarks/);
 assert.match(ask('show proactive settings'),/release snoozed.*10:30.*journal off/);
});
test('a chart change, session release, time limit or account change drops the earlier explanation',async()=>{
 for(const stop of [r=>r.move(),r=>r.c.release(),r=>r.advance(600000),r=>r.disk.delete('ms-acct')]){
  const r=rig();await r.suggest();stop(r);
  assert.doesNotMatch(r.ask('why no news tips?'),/no new matching release/);
 }
});
test('coach suppression and busy delivery do not use the daily allowance',async()=>{
 const {ask,suggest,enableNews}=rig();
 enableNews();
 await suggest({coachDay:Date.UTC(2026,4,5)/86400000});
 assert.match(ask('why no proactive remarks today?'),/coach already spoke/);
 await suggest({free:()=>false});
 assert.match(ask('why no release tips?'),/conversation was busy/);
 assert.match(ask('why no journal tips?'),/before I reached/);
 assert.match(await suggest(),/hidden event/);
});
