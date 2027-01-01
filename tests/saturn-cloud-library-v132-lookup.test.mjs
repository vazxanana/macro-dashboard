import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const {sourceReader}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const questions=[
  'Check the file I sent you for gold',
  'What did I upload about gold?',
  'Look through my uploads for gold',
  'Search my uploads for gold',
  'What does my uploaded PDF say about gold?',
  'Can you check my notes for gold?',
  'Use the material I sent you to explain gold'
];
function fixture(allowed=true){
  const calls=[],views=[];
  const reader=sourceReader({
    allowed:()=>allowed,clock:()=>1000000,storage:()=>({getItem:()=>null}),
    lookup:async body=>{calls.push(body);return {state:'empty'};},
    paint:view=>views.push(view)
  });
  return {reader,calls,views};
}
const gold=[{action:'companionEvidence',prompt:'gold'}];
for(const question of questions)test(question,async()=>{
  const {reader,calls}=fixture();
  assert.equal(reader.handle(question),true);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(calls,gold);
});

test('bare uploads asks for a topic before sending anything',()=>{
  const {reader,calls,views}=fixture();
  assert.equal(reader.handle('search my uploads'),true);
  assert.match(views.at(-1).status,/what should i look up|which subject/i);
  assert.deepEqual(calls,[]);
  assert.equal(reader.handle('gold'),true);
  assert.deepEqual(calls,gold);
});

test('denied and negated requests never query evidence',()=>{
  const denied=fixture(false),normal=fixture();
  for(const q of questions){
    denied.reader.handle(q);
    normal.reader.handle('Do not '+q);
  }
  assert.deepEqual(denied.calls,[]);
  assert.deepEqual(normal.calls,[]);
});

test('page-only gate stops private requests before reader dispatch',()=>{
  const script=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
  const start=script.indexOf('if(localOnly.checked&&/\\b(?:my notes');
  const end=script.indexOf('if(reader.handle(q))',start);
  assert.ok(start>=0&&end>start);
  const gate=runInNewContext('(q,localOnly,status)=>{'+script.slice(start,end)+'}');
  for(const q of [...questions,'search my uploads']){
    const status={};
    gate(q,{checked:true},status);
    assert.match(status.textContent,/unavailable in page-only mode/);
    const enabled={};
    gate(q,{checked:false},enabled);
    assert.equal(enabled.textContent,undefined);
  }
});
