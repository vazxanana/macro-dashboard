import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import api from '../assets/pet-tasks.js';
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('function swingMemoryRequest('),source.indexOf('function replyLengthIntent('));
const parse=new Function(fn+';return swingMemoryRequest;')();
test('spoken settings are reduced to the same fields as a chart capture',()=>{
 for(const q of ['Set my swing defaults to 60 candles, nearest only','Always use sixty bars closest for A and V levels','Saturn, can you remember my A/V settings as sixty candles nearest please?','Remember I prefer the last sixty closed bars, nearest for swing levels'])
  assert.deepEqual(parse(q,api),{operation:'save',count:60,filter:'nearest'},q);
 assert.deepEqual(parse('Save my swing settings as 100 bars',api),{operation:'save',count:100,filter:null});
});
test('reading, forgetting and capturing settings are separate from drawing or trading',()=>{
 for(const [q,operation] of [['Remember these swing settings','capture'],['What are my A and V defaults?','read'],['Clear my swing settings','forget']])
  assert.deepEqual(parse(q,api),{operation});
 for(const q of ['Remember my swing settings 301 bars','Remember my swing settings 20 candles then buy','Set swing defaults to 30.5 candles'])
  assert.equal(parse(q,api)?.operation,'invalid');
 for(const q of ['Forget everything','Mark A and V levels','Remember these swing settings and place a trade','Show swing highs','Save my chart'])
  assert.equal(parse(q,api),null);
});
