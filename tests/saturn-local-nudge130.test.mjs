import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

function rig(){
 let now=new Date(2026,4,5,10).getTime();
 const disk=new Map([['ms-acct',JSON.stringify({u:'alice'})]]);
 const world={alerts:()=>[],lines:()=>[],journal:()=>[],
  events:()=>[{key:'USD|CPI',at:new Date(now+7200000).toISOString()}]};
 const create=()=>P.create({u:'alice',now:()=>now,world,desk:{key:k=>k,name:()=> 'gold'},
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v)})});
 const c=create();
 return {c,create,world,advance:ms=>now+=ms,near:()=>c.suggest({market:'xau'}),status:()=>c.heard('show proactive snoozes').text};
}

test('a topic timer survives reopening and expires at the minute boundary',async()=>{
 const {c,create,near,advance}=rig();
 assert.match(c.heard('please snooze news tips for half an hour').text,/release snoozed until/);
 assert.match(create().heard('when will news tips resume?').text,/10:30/);
 advance(1800000-1);
 assert.equal(await near(),'');
 advance(1);
 assert.match(await near(),/CPI/);
});

test('cancelling the global timer preserves independent topic snoozes and permanent exclusions',async()=>{
 const {c,status,near}=rig();
 c.heard('stop journal tips');
 c.heard('pause news nudges until tomorrow');
 c.heard('mute proactive remarks for two hours');
 c.heard('cancel remark snooze');
 assert.match(status(),/release snoozed until .*00:00.*journal off/);
 assert.equal(await near(),'');
 c.heard('resume news nudges');
 assert.match(await near(),/CPI/);
 assert.match(status(),/journal off/);
});

test('a relative snooze requires a fresh delivered remark and keeps the daily quota',async()=>{
 const {c,status,near}=rig();
 assert.equal(c.heard('snooze that for two days'),null);
 assert.match(await near(),/CPI/);
 assert.match(c.heard('snooze that for two days').text,/release snoozed/);
 c.heard('cancel news snooze');
 assert.match(status(),/release on.*already been used/);
 assert.equal(await near(),'');
});

test('another window can pause the release while the calendar is loading',async()=>{
 const {create,world,near,status}=rig();
 const other=create(),read=world.events;
 world.events=()=>{other.heard('snooze news tips for fifteen minutes');return read();};
 assert.equal(await near(),'');
 assert.match(status(),/release snoozed until .*10:15/);
 assert.doesNotMatch(status(),/already been used/);
});

test('an invalid duration or vague reference cannot overwrite a valid snooze',async()=>{
 const {c,near,advance,status}=rig();
 await near();
 advance(600001);
 assert.equal(c.heard('snooze that for a week'),null);
 c.heard('snooze journal remarks for a week');
 const before=status();
 assert.match(c.heard('snooze journal remarks for 0 minutes').text,/Choose/);
 assert.equal(status(),before);
});
