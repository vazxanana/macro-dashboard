import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routeLead}=createRequire(import.meta.url)('../assets/companion-live.js');
const preview='Route preview at 0% tolerance. 2 additions total. Silver 30m, add EMA 40, 1 kept. Oil 1h, add SMA 10, 2 kept.';
const instruction='Say “approve route” within 30 seconds';
test('Voice lead summarizes an actual multi-chart preview without speaking the approval command',()=>{
  const response=preview+' '+instruction+' to visit every listed chart and apply these changes.';
  assert.equal(routeLead(response),'Review 2 additions at 0 percent tolerance on screen within 30 seconds.');
  assert.equal(routeLead('Routine 1. '+response),routeLead(response));
  assert.doesNotMatch(routeLead(response),/approve|silver|oil|EMA|SMA/i);
});
test('Voice lead preserves decimal tolerance and singular count inside a longer summary',()=>{
  const body='Covers 1 of 2 charts at 3.34% tolerance, 1 addition total. Route preview at 3.34% tolerance. 1 addition total. Gold 1h, add EMA 20, 0 kept. ';
  assert.equal(routeLead(body+instruction+' to apply only the included charts.'),'Review 1 addition at 3.34 percent tolerance on screen within 30 seconds.');
});
test('Voice lead declines conflicting timers, duplicate instructions, unsupported counts and unrelated text',()=>{
  const body=preview+' '+instruction+'.';
  for(const text of [null,preview,instruction,instruction+'. '+preview,body+' Expires in 15 seconds.',
    'Deadline 10s. '+body,body+' '+instruction,preview+' '+body,body.replace('30 seconds','60 seconds'),
    body.replace('0%','26%'),body.replace('2 additions','9 additions'),body.replace('2 additions','1 additions'),
    body.replace('approve route','approve repairs'),body.replace('Route preview','Study preview')])
    assert.equal(routeLead(text),null,text);
});
