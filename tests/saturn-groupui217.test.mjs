import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const match=src.match(/^ function drawingColourGroup\([^\n]*\{[\s\S]*?^ \}/m);
assert.ok(match);
const run=vm.runInNewContext('('+match[0]+')');
const parse=q=>JSON.parse(JSON.stringify(run(q)));
const edit=(name,colour,all=false)=>({query:'find your '+name,colour,all});

test('individual colours and scopes survive compound drawing requests',()=>{
 assert.deepEqual(parse('make all your boxes blue and your Fibonacci purple'),[edit('boxes','blue',true),edit('fibonacci','purple')]);
 assert.deepEqual(parse('Saturn, please turn your supply red, demand green, and all of your trend lines gray.'),[edit('supply','red'),edit('demand','green'),edit('trend lines','grey',true)]);
 assert.deepEqual(parse('set your support and resistance and your Fibonacci to teal'),[edit('support and resistance','teal'),edit('fibonacci','teal')]);
 assert.deepEqual(parse('paint all your boxes gold then make your highs and lows orange'),[edit('boxes','gold',true),edit('highs and lows','orange')]);
});

test('bulk changes and resets require explicit scope',()=>{
 assert.deepEqual(parse('reset all your drawing colours'),[edit('drawing','reset',true)]);
 assert.deepEqual(parse('restore the colors of all my Saturn drawings'),[edit('drawings','reset',true)]);
 assert.deepEqual(parse('change all your supply and demand to red'),[edit('supply and demand','red',true)]);
 assert.deepEqual(parse('make all your boxes and your trend line blue'),[edit('boxes','blue',true),edit('trend line','blue')]);
 for(const q of ['make your boxes blue','make that one blue','reset its colour','make all boxes red','make all your boxes red?','make all your boxes red then buy gold','make your boxes red and remove your Fibonacci','make all your boxes blue except Fibonacci','make all your boxes blue and','make all your boxes purple and '+Array(8).fill('your fib red').join(' and ')])
  assert.equal(parse(q),null,q);
});
