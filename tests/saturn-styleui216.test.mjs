import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const functions=['removalAnswer','drawingColourRequest','drawingColourReply'].map(name=>{
 const match=source.match(new RegExp('^ function '+name+'\\([^\\n]*\\{[\\s\\S]*?^ \\}','m'));
 assert.ok(match,'Expected standalone '+name);
 return match[0];
});
const reply=vm.runInNewContext(functions.join('\n')+'\ndrawingColourReply');
const names=['1. Range box, 50 candles','2. Range box, 20 candles'];



const parse=vm.runInNewContext(functions.join('\n')+'\ndrawingColourRequest');
test('preview and direct references select an exact drawing for a colour change',()=>{
 for(const q of ['make that one blue','turn it blue','change its colour to blue','colour it blue']){
  assert.deepEqual({...reply(q,names,1,null)},{action:'colour',index:1,colour:'blue'},q);
 }
 assert.equal(reply('reset its colour',names,0,null).colour,'reset');
 assert.equal(reply('make the 20 candle box red',names,0,null).index,1);
 assert.equal(reply('make number 1 gray',names,1,null).colour,'grey');
 assert.equal(reply('make it blue',names,null,null).index,null);
 assert.deepEqual({...parse('please make your Fibonacci purple')},{colour:'purple',reference:'find your fibonacci'});
});
test('ambiguous changes require a selection and never use mixed commands',()=>{
 assert.equal(reply('the second one',names,null,'red').index,1);
 assert.equal(reply('number 9',names,null,'red').index,null);
 for(const q of ['not the first one','show me the second one','cancel','remove number 2','the first one?','make it pink then remove it','do not make it red'])
  assert.equal(reply(q,names,1,'blue'),null,q);
});
