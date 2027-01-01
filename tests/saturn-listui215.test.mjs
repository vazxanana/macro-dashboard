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


test('browsing a list never treats numbers, questions or navigation as removals',()=>{
 for(const q of ['2','pick the second one','the newer one','next','remove the second one?','remove that one?','the 20 candle box']){
  assert.equal(reply(q,names,0,true).action,'preview',q);
 }
 for(const q of ['done','cancel','stop highlighting','keep it'])
  assert.equal(reply(q,names,0,true).action,'cancel',q);
 assert.equal(reply('the second one',names,0,false).action,'remove');
});

test('browsing requires an explicit removal and an identifiable target',()=>{
 assert.deepEqual({...reply('remove number 2',names,null,true)},{action:'remove',index:1});
 assert.deepEqual({...reply('remove that one',names,0,true)},{action:'remove',index:0});
 assert.equal(reply('remove that one',names,null,true).action,'retry');
 for(const q of ['remove none','show me the second then remove that one','do not remove that one','next and remove that one'])
  assert.notEqual(reply(q,names,0,true)?.action,'remove',q);
});
