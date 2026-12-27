import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {fibonacciExtensions}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const bars=values=>values.map((v,i)=>({time:i+1,open:v,close:v,high:v,low:v}));
test('Upward extensions project from the earlier low through the later high within the requested window',()=>{
  const result=fibonacciExtensions(bars([99,15,10,12,13,14,15,16,17,20,18]),10);
  assert.deepEqual(result,{from:3,to:11,labels:[127.2,161.8,200,261.8],levels:[1.272,1.618,2,2.618].map(r=>10+10*r)});
});
test('Downward extensions omit zero and negative prices without shifting labels',()=>{
  assert.deepEqual(fibonacciExtensions(bars([20,19,18,17,16,15,14,13,12,10]),10),
    {from:1,to:10,labels:[127.2,161.8],levels:[20-10*1.272,20-10*1.618]});
  assert.equal(fibonacciExtensions(bars([20,19,18,17,16,15,14,13,12,1]),10),null);
});
test('Ambiguous extremes, invalid counts, insufficient history and overflowing projections fail safely',()=>{
  const data=bars(Array.from({length:301},(_,i)=>i+1));
  for(const count of [9,301,10.5,'10'])assert.equal(fibonacciExtensions(data,count),null);
  assert.equal(fibonacciExtensions(data.slice(0,9),10),null);
  assert.equal(fibonacciExtensions(bars([1,2,3,4,5,6,7,8,9,Number.MAX_VALUE]),10),null);
  Object.assign(data.at(-1),{high:400,low:1});
  assert.equal(fibonacciExtensions(data,300),null);
});
