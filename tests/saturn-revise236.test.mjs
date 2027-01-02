import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'},{market:'btc',frame:'5m'},{market:'es',frame:'1h'}];
const sources=[
 {source:1,drawings:['draw a blue box','draw purple fibonacci','draw key levels']},
 {source:2,drawings:['draw a red box','draw green fibonacci','draw key levels']}
];
const query='copy the box to Gold in teal and the Fibonacci to ES in orange then copy the key levels to Gold';
const parse=q=>tasks.sourcedPanelDrawings(q,panels,sources);
function next(prompt,source){
 const choice=prompt.choices.find(item=>item.source===source);
 assert.ok(choice);
 return parse(choice.command);
}
function answered(...answers){
 let prompt=parse(query);
 const history=[];
 for(const source of answers){
  const {choices,subject,position}=prompt;
  history.push({choices,subject,position,source});
  prompt=next(prompt,source);
 }
 assert.equal(prompt.position,answers.length);
 return history;
}
const revise=(q,history)=>tasks.reviseSourceReply(q,panels,sources,history);

test('correcting an earlier source rebuilds later choices and preserves independent answers and colours',()=>{
 for(const [q,initial,changed] of [['actually, use Nasdaq for the box',2,1],
  ['change the box to panel 2',2,1],['actually the box from Bitcoin',1,2]]){
  const history=answered(initial,2),before=structuredClone(history);
  const result=revise(q,history);
  assert.ok(result?.prompt?.choices,q);
  assert.equal(result.prompt.position,2);
  assert.deepEqual(result.history.map(h=>h.source),[changed,2]);
  assert.equal(Object.hasOwn(result,'steps'),false);
  assert.equal(Object.hasOwn(result.prompt,'steps'),false);
  assert.deepEqual(next(result.prompt,1),{steps:[
   {source:changed,index:0,drawing:'draw a teal box'},
   {source:2,index:3,drawing:'draw orange fibonacci'},
   {source:1,index:0,drawing:'draw key levels'}
  ]});
  assert.deepEqual(history,before);
 }
});

test('go back removes exactly one answer, including after a correction',()=>{
 const revised=revise('change the box to panel 2',answered(2,2));
 const back=revise('go back',revised.history);
 assert.deepEqual(back.history.map(h=>h.source),[1]);
 assert.equal(back.prompt.position,1);
 assert.equal(back.prompt.subject,'the fibonacci');
 assert.deepEqual(back.prompt,next(parse(query),1));
 const first=revise('change previous answer',back.history);
 assert.deepEqual(first.history,[]);
 assert.deepEqual(first.prompt,parse(query));
});

test('unoffered sources and unknown prior answers cannot change the previous choices',()=>{
 const history=answered(1,2),before=structuredClone(history);
 for(const q of ['change the box to panel 4','actually, use Gold for the box','change the trend line to panel 2']){
  const result=revise(q,history);
  assert.ok(result?.error,q);
  for(const field of ['steps','command','prompt'])assert.equal(Object.hasOwn(result,field),false);
 }
 assert.deepEqual(history,before);
});

test('plain selections, unrelated text and unsafe revisions do not trigger a correction',()=>{
 const history=answered(1,2);
 for(const q of ['panel 3','from Bitcoin','show me the chart','do not go back',
  'change the box to panel 2 then buy gold','go back and cancel orders','actually the box from Bitcoin?'])
  assert.equal(revise(q,history),null,q);
});
