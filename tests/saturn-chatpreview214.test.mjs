import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const functions=['removalAnswer','removalReply'].map(name=>{
 const match=source.match(new RegExp('^ function '+name+'\\([^\\n]*\\{[\\s\\S]*?^ \\}','m'));
 assert.ok(match,'Expected standalone '+name);
 return match[0];
});
const reply=vm.runInNewContext(functions.join('\n')+'\nremovalReply');
const names=['1. Range box, 50 candles','2. Range box, 20 candles'];

function expectReply(q,pinned,action,index=null,options=names){
 const result=reply(q,options,pinned);
 assert.ok(result,q);
 assert.deepEqual({...result},{action,index},q+' with pin '+pinned);
}

test('inspect a box by position or candle count before removing it',()=>{
 expectReply('show me the first one',null,'preview',0);
 expectReply('highlight the 20 candle box',0,'preview',1);
 expectReply('remove that one',1,'remove',1);
 expectReply('remove that one',null,'retry');
 expectReply('keep it',0,'cancel');
});

test('navigate previews without wrapping or guessing the reference',()=>{
 expectReply('next',0,'preview',1);
 expectReply('previous',1,'preview',0);
 expectReply('next',1,'retry');
 expectReply('previous',0,'retry');
 for(const q of ['next','previous','the other one'])expectReply(q,null,'retry');
 expectReply('the other one',0,'preview',1);
 expectReply('the other one',1,'preview',0);
 expectReply('the other one',0,'retry',null,[...names,'3. Range box, 30 candles']);
});

test('explicit numbered choices override a pin, invalid choices do not fall back to it',()=>{
 expectReply('number 2',0,'remove',1);
 expectReply('remove the first one',1,'remove',0);
 expectReply('cancel',null,'cancel');
 expectReply('number 3',0,'retry');
 expectReply('show me the 30 candle box',0,'retry');
 assert.equal(reply('what is the weather today?',names,0),null);
});

test('negations and mixed instructions never authorize removal',()=>{
 for(const q of ["don't remove that one",'not the first one','do not remove number 2',
  'keep it and remove that one','show me the first one then remove it',
  'remove that one and the other one','1 or 2','next and remove that one']){
  for(const pin of [null,0,1])assert.notEqual(reply(q,names,pin)?.action,'remove',q);
 }
});

test('questions preview the candidate without removing any of the requested layers',()=>{
 expectReply('the second one?',null,'preview',1);
 expectReply('remove that one?',0,'preview',0);
 expectReply('remove that one?',null,'retry');
});
