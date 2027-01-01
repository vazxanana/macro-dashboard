import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const bulk='please forget all my goals',confirm='confirm forget all my goals';
function fixture(){
  let now=new Date(2026,10,10,12).getTime();
  const data=new Map();
  const store=()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
  const open=(user='member')=>{
    const brain=tasks.brain(user,store,store,()=>now);
    return q=>brain.respond(q);
  };
  const ask=open(),read=()=>JSON.parse(data.get('aureum.saturn.learning.v2:member'));
  ask('my goal is Reduce FOMO');
  return {ask,read,open,advance:ms=>now+=ms};
}

test('forget my goal 1 removes just the numbered goal and its progress after reopening',()=>{
  const {ask,open,read}=fixture();
  ask('worked on goal 1');ask('add goal Keep notes');ask('worked on goal 2');
  ask('remember about me I like checklists');ask('log mistake Late entry');
  const before=read();
  const result=ask('forget my goal 1');
  assert.equal(result?.private,true);assert.match(result.text,/Removed.*Reduce FOMO/);
  assert.equal(open()('show goals').text,'1. Keep notes');
  assert.deepEqual(read().personal.goals,before.personal.goals.filter(x=>x.text==='Keep notes'));
  assert.deepEqual(read().personal.memories,before.personal.memories);
  assert.deepEqual(read().notes,before.notes);
});

test('rename consumes only the connector, keeps case, progress and legacy syntax',()=>{
  const {ask,open,read}=fixture();
  ask('worked on goal 1');
  const days=read().personal.goals[0].days;
  ask('rename goal 1 to Journal twice');
  assert.equal(open()('show goals').text,'1. Journal twice');
  assert.deepEqual(read().personal.goals[0].days,days);
  assert.equal(read().personal.goals[0].text,'Journal twice');
  ask('please rename my goal 1 to Talk to Sam');
  assert.deepEqual(read().goals,['Talk to Sam']);
  ask('rename goal 1 to');assert.deepEqual(read().goals,['Talk to Sam']);
  ask('rename goal 1 Legacy title');assert.deepEqual(read().goals,['Legacy title']);
});

test('bulk removal requires a private explicit confirmation and preserves unrelated records',()=>{
  const {ask,open,read}=fixture();
  ask('add goal Archive');ask('complete goal 2');ask('add goal Take breaks');
  ask('remember about me I like checklists');ask('plan today Read notes');ask('log mistake Late entry');
  const other=open('other');other('add goal Separate');
  const before=read(),prompt=ask(bulk);
  assert.equal(prompt?.private,true);assert.match(prompt.text,/confirm forget all my goals/i);
  assert.deepEqual(read(),before);
  assert.match(ask(confirm).text,/cleared/);
  assert.match(open()('show goals').text,/No current goals/);
  assert.deepEqual(read().personal.finished,[]);
  for(const k of ['memories','plan'])assert.deepEqual(read().personal[k],before.personal[k]);
  assert.deepEqual(read().notes,before.notes);
  assert.equal(other('show goals').text,'1. Separate');
  ask('add goal New');ask(confirm);assert.deepEqual(read().goals,['New']);
});

test('ambiguous, negative, conditional and interrogative requests never remove goals',()=>{
  const {ask,read}=fixture();
  ask('add goal Keep notes');
  const before=read();
  for(const q of ['forget my goal','forget goal 1?','complete goal 1?','forget my goal 1?','forget my goal 1 or 2',
    'forget my goal 1 and 2','forget goal 1 if I miss today','if I miss today forget my goal 1',
    'do not forget my goal 1','forget my goal 0','forget my goal 3','forget goals?',
    'forget all my goals unless I object','please forget all my goals?','confirm forget all my goals']){
    ask(q);assert.deepEqual(read(),before,q);
  }
});

test('bulk confirmation is immediate, one-use, time-limited and tied to the original session and list',()=>{
  const {ask,read,open,advance}=fixture();
  for(const q of ['yes','cancel','show goals','confirm forget all my goals?','confirm forget all my goals if ready']){
    ask(bulk);ask(q);ask(confirm);assert.deepEqual(read().goals,['Reduce FOMO'],q);
  }
  ask(bulk);open()(confirm);assert.deepEqual(read().goals,['Reduce FOMO']);
  ask(bulk);advance(120000);ask(confirm);assert.deepEqual(read().goals,['Reduce FOMO']);
  ask(bulk);open()('add goal Another');ask(confirm);assert.deepEqual(read().goals,['Reduce FOMO','Another']);
  ask('forget goals');assert.deepEqual(read().goals,['Reduce FOMO','Another']);
  ask(confirm);assert.deepEqual(read().goals,[]);
});

test('a recreated goal with the same title invalidates a pending confirmation',()=>{
  const {ask,open,read}=fixture(),other=open();
  ask(bulk);other('please remove my goal 1');other('add goal Reduce FOMO');
  assert.match(ask(confirm).text,/changed/);
  assert.deepEqual(read().goals,['Reduce FOMO']);
});

test('cancelling and moving the clock backwards both invalidate the request',()=>{
  const {ask,read,advance}=fixture();
  ask(bulk);assert.match(ask('cancel').text,/cancelled/);ask(confirm);
  assert.deepEqual(read().goals,['Reduce FOMO']);
  ask(bulk);advance(-1);ask(confirm);
  assert.deepEqual(read().goals,['Reduce FOMO']);
});
