import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {pairedReading}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const setting=(...rows)=>({t:'ema',n:20,rows,count:rows.length});
test('Paired reading covers each period in two distinct files before considering passage length',()=>{
 const items=[setting(1,2,3),{...setting(1,2,4),n:50}],before=structuredClone(items);
 assert.deepEqual(pairedReading(items,['a','b','c','d'],[100,100,1,1]),[1,2]);
 assert.deepEqual(items,before);
 assert.deepEqual(pairedReading(items,['a','a','b','b'],[6,4,5,2]),[2,3,4]);
});
test('Paired reading minimizes total length then selects earliest original row indices',()=>{
 const items=[setting(4,3,1,2)];
 assert.deepEqual(pairedReading(items,['a','a','b','b'],[5,2,6,3]),[2,4]);
 assert.deepEqual(pairedReading(items,['a','a','b','b'],[2,2,3,3]),[1,3]);
 assert.deepEqual(pairedReading(items,['a','b','c','d'],[7,3,5,4]),[2,4]);
});
test('Paired reading ignores blank labels and repeated copies of a normalized filename',()=>{
 const files=['Report  A',' report a ','','   ','REPORT A','Report B'];
 assert.deepEqual(pairedReading([setting(1,1,2,3,4,5)],files,files.map(()=>1)),[]);
 assert.deepEqual(pairedReading([setting(1,1,2,3,4,5,6)],files,files.map(()=>1)),[1,6]);
});
test('Paired reading rejects malformed rows, missing sources and oversized excerpts',()=>{
 for(const rows of [[0,2],[1,3],[1,1.5],[1],[1,1]])assert.deepEqual(pairedReading([setting(...rows)],['a','b'],[1,1]),[]);
 assert.deepEqual(pairedReading([setting(1,2)],['a','b'],[1,-1]),[]);
 assert.deepEqual(pairedReading([],['a','b'],[1,2]),[]);
 const files=Array.from({length:13},(_,i)=>String(i));
 assert.deepEqual(pairedReading([setting(1,12)],files.slice(0,12),Array(12).fill(1)),[1,12]);
 assert.deepEqual(pairedReading([setting(1,12)],files,Array(13).fill(1)),[]);
});
