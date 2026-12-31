import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {topicChoice}=createRequire(import.meta.url)('../assets/companion-live.js');
const labels=['Support','E M A','Trend line'];
test('Topic selection accepts an exact label or bounded spoken choice',()=>{
  for(const [text,index] of [['support.',0],['E M A',1],['trend line',2],['first',0],['the second one',1],['number two',1],['3rd',2],['number 1',0]])
    assert.equal(topicChoice(text,labels),index);
});
test('Affirmation requires a single label and dismissal is explicit',()=>{
  assert.equal(topicChoice('Yes!',labels.slice(0,1)),0);
  assert.equal(topicChoice('yes',labels),null);
  for(const text of ['No','neither.'])assert.equal(topicChoice(text,labels),-1);
});
test('Topic choices reject actions, ambiguous labels, malformed lists and out-of-range answers',()=>{
  for(const text of ['third','number 3','number four','the second one and apply','open gold','support then approve','EMA','yes please',null])
    assert.equal(topicChoice(text,labels.slice(0,2)),null);
  for(const options of [null,[],[''],['Support','support'],[...labels,'more'],[null]])
    assert.equal(topicChoice('support',options),null);
  assert.equal(topicChoice('open gold',['open gold']),null);
});
