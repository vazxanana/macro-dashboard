import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const code=source.slice(source.indexOf('function replyLengthIntent('),source.indexOf('function replyPreview('));
const mount=localStorage=>vm.runInNewContext(code+'\nreplyLengthSettings(element())',{
 localStorage,element:()=>({append(){},setAttribute(){}})
});

test('explicit length preferences survive reload without storing chat text',()=>{
 const map=new Map();
 const store={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const ui=mount(store);
 assert.equal(ui.value,'default');
 for(const phrase of ['keep replies short','Please keep your answers concise.','I prefer brief replies']){
  assert.equal(ui.handle(phrase),'Short replies.');
  assert.equal(mount(store).value,'short');
 }
 assert.equal(map.size,1);
 assert.deepEqual([...map.values()],['short']);
 ui.handle('use detailed replies');
 assert.equal(mount(store).value,'detailed');
 assert.equal(ui.handle('What is my reply length?'),'Detailed replies.');
 ui.handle('reset reply length');
 assert.equal(map.size,0);
});

test('per-turn instructions, questions and mixed commands never change future answers',()=>{
 const ui=mount({getItem:()=>'<unknown>'});
 for(const q of ['shorter','explain this in detail','keep replies short and open gold','do not use detailed replies','should I use detailed replies?','write a brief reply']){
  assert.equal(ui.handle(q),null);
  assert.equal(ui.value,'default');
 }
});

test('unavailable storage makes the setting explicitly session-only',()=>{
 const fail=()=>{throw Error('blocked');};
 const ui=mount({getItem:fail,setItem:fail,removeItem:fail});
 assert.match(ui.handle('use short replies'),/session only/);
 assert.equal(ui.value,'short');
 assert.match(ui.handle('reset reply length'),/session only/);
 assert.equal(ui.value,'default');
});
