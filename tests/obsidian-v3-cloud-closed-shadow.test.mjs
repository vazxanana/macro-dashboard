import test from 'node:test';
import assert from 'node:assert/strict';
import {stitchCompleted} from '../council/obsidian-v3-cloud-closed-shadow.mjs';

const edge=1797810600;
const base=t=>({time:t,complete:true,volume:2,open:90,high:92,low:88,close:91});
const f=(t,complete=true)=>({time:new Date(t*1000).toISOString(),complete,volume:2,
  mid:{o:'90',h:'92',l:'88',c:'91'}});
const seed=[base(edge-600)];
test('closed cloud replay appends verified matching overlap only, ignoring provisional and future bars',()=>{
  assert.deepEqual(stitchCompleted(seed,[f(edge-600),f(edge-300),f(edge),f(edge+300,false),f(edge+600)],edge),
    [...seed,base(edge-300),base(edge)]);
});
test('refuses missing, revised, duplicate or uncompleted candles',()=>{
  for(const bars of [[f(edge-300),f(edge)],[f(edge-600),f(edge)],[f(edge-600),f(edge-300),f(edge,false)],
    [f(edge-600),f(edge-300),f(edge-300),f(edge)],
    [{...f(edge-600),volume:3},f(edge-300),f(edge)]]) assert.equal(stitchCompleted(seed,bars,edge),null);
});
