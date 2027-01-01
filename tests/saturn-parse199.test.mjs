import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const parse=tasks.chartSavedTarget;
const names=['London Lines','Pulse','São Paulo, 2','High & Low'];
const length=value=>({field:'length',value});
const labels=value=>({field:'labels',value});

test('named and numbered edits apply only to the supplied saved indicator order',()=>{
 for(const [text,index,...inputs] of [
  ['change the length to 20 on London Lines',0,length(20)],
  ['set the second indicator length to 20',1,length(20)],
  ['turn off labels on the first one',0,labels(false)],
  ['change the length to 16 on the second one',1,length(16)],
  ['Saturn, could you set length to twenty on PULSE?',1,length(20)],
  ['change the length to 8 and multiplier to 1.5 on “Sa\u0303o Paulo, 2”',2,length(8),{field:'multiplier',value:1.5}],
  ['switch labels on for "High & Low"',3,labels(true)],
  ["change the third indicator's length to 3",2,length(3)],
  ['hide the labels on the fourth indicator',3,labels(false)]
 ]){
  for(const pending of [false,true])assert.deepEqual(parse(text,names,pending),{index,inputs},text);
 }
 assert.deepEqual(parse('set period to 10 on London Lines',names.slice().reverse()),{index:3,inputs:[{field:'period',value:10}]});
});

test('a short choice requires a pending clarification and never supplies a new setting',()=>{
 for(const [text,index] of [['the second one',1],['number 2',1],['2',1],['LONDON   LINES',0],['Pulse',1],
   ['“São Paulo, 2”',2],['High & Low',3],['Saturn, please the fourth one.',3]]){
  assert.equal(parse(text,names),null,text);
  assert.deepEqual(parse(text,names,true),{index,inputs:null},text);
 }
 assert.equal(parse('2',names,1),null);
});

test('out of range, partial, duplicate and ambiguous names cannot identify a saved indicator',()=>{
 for(const text of ['0','5','number 22','the fifth one','the last chart','London','the second panel',
  'turn off labels on panel 2','change the length to 20 on Gold','the second one or first one','2 and 3',
  'set the second indicator length to 20 on the first one','set length to 10 on Pulse and London Lines',
  'change the length to 20','show labels','undo that setting','Pulse?','2\n',null,{}]){
  assert.equal(parse(text,names,true),null,String(text));
 }
 for(const bad of [[],null,'Pulse',['Pulse',' PULSE '],['SãO','sa\u0303o'],['Pulse',null],['Pulse',''],['Pulse','hello\nworld'],Array(9).fill('Pulse')])
  assert.equal(parse('Pulse',bad,true),null);
 assert.equal(parse('2',['2','Pulse'],true),null);
 assert.deepEqual(parse('"2"',['2','Pulse'],true),{index:0,inputs:null});
 assert.equal(parse('the first one',['Pulse','the first one'],true),null);
});

test('trading, conditional and mixed commands cannot become saved indicator edits',()=>{
 for(const text of ['set input risk to 2 on Pulse','change length to 20 and sell Gold on Pulse',
  'turn off labels on London Lines then close trades','number 2 and place an order','the first one if Gold falls',
  'cancel all orders','buy Gold','change the length to 12 on buy Gold','delete Pulse','plot(close)',
  'turn off labels on the second chart','set length to 10 on Pulse then draw Fibonacci']){
  assert.equal(parse(text,[...names,'buy Gold','cancel all orders','plot(close)'],true),null,text);
 }
});
