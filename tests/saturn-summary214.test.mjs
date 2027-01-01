import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const run=(env,q)=>tasks.run(tasks.directDrawing(q,env),env);
async function setup(){
  const page=historyPage();
  for(const q of ['draw a box','draw a box over the last 20 candles','draw Fibonacci',
    'draw Fibonacci over the last 20 candles','draw a trend line']){
    const result=await run(page.env,q);
    assert.ok(result.ok,result.text);
  }
  return page;
}

test('summary describes every requested scope and protected mark without consuming a choice',async()=>{
  const {env,layers}=await setup();
  const before=layers.slice();
  for(const [query,expected] of [
    ['remove the box','box'],
    ['remove the box but keep the trend line','box, keeping trend line'],
    ['remove Fibonacci and box','Fibonacci and box'],
    ['remove all boxes and Fibonacci but keep the trend line','all boxes and Fibonacci, keeping trend line'],
    ['remove the last fib and box','last Fibonacci and box'],
    ['remove all Fibonacci and the last trend line and box','all Fibonacci drawings, last trend line, and box']
  ]){
    const receipt=await run(env,query);
    assert.equal(tasks.namedRemovalSummary(receipt,env),expected,query);
    assert.equal(tasks.namedRemovalChoices(receipt,env).length,2);
    assert.deepEqual(layers,before);
  }
});

test('the second choice retains the full summary and the first receipt expires',async()=>{
  const {env,layers}=await setup();
  const receipt=await run(env,'remove Fibonacci and box but keep the trend line');
  const expected='Fibonacci and box, keeping trend line';
  assert.equal(tasks.namedRemovalSummary(receipt,env),expected);
  const next=await tasks.run(tasks.selectNamedRemoval(receipt,env,0),env);
  assert.equal(tasks.namedRemovalSummary(receipt,env),null);
  assert.equal(tasks.namedRemovalSummary(next,env),expected);
  assert.equal(layers.length,5);
  const result=await tasks.run(tasks.selectNamedRemoval(next,env,1),env);
  assert.ok(result.ok,result.text);
  assert.equal(tasks.namedRemovalSummary(next,env),null);
  assert.equal(tasks.namedRemovalSummary(result,env),null);
  assert.equal(layers.length,3);
});

test('summaries reject incomplete requests, fabricated receipts, stale charts and expired choices',async()=>{
  const {env,setNow,cx}=await setup();
  const missing=await run(env,'remove the box and supply zone');
  assert.equal(tasks.namedRemovalSummary(missing,env),null);
  assert.equal(tasks.namedRemovalChoices(missing,env),null);
  const receipt=await run(env,'remove the box');
  assert.equal(tasks.namedRemovalSummary({...receipt},env),null);
  assert.equal(tasks.namedRemovalSummary(receipt,{...env}),null);
  cx.replay=()=>true;
  assert.equal(tasks.namedRemovalSummary(receipt,env),null);
  cx.replay=()=>false;
  setNow(121000);
  assert.equal(tasks.namedRemovalSummary(receipt,env),null);
});
