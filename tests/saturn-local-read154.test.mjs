import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

function chart(){
  const p=historyPage();
  for(const b of p.bars.slice(-31))Object.assign(b,{open:10,high:11,low:9,close:10});
  Object.assign(p.bars.at(-25),{high:13,low:8});
  Object.assign(p.bars.at(-11),{high:14,close:14});
  Object.assign(p.bars.at(-10),{open:14,high:15,low:13,close:14});
  Object.assign(p.bars.at(-1),{high:700,close:600});
  p.say=async(q,re)=>assert.match((await p.ask(q)).text,re,q);
  return p;
}
async function outcomes(count=10){
  const p=chart();
  await p.ask('did price close above '+(count===10?13:1)+' over '+count+' candles?');
  await p.say('what happened after each match?',/complete/);
  return p;
}
test('explain a preview by start label without replacing the approval',async()=>{
  const p=await outcomes();
  await p.say('mark lower outcomes',/1 of 1 lower/);
  const approve=tasks.planContext('approve drawing',p.env);
  await p.say('explain outcome marker two',/Pending preview.*Start 2 at 14.*candle 3 at 10.*Approval is still pending/s);
  await p.say('next outcome marker',/kept the selection/);
  await p.say('current outcome marker',/Start 2 at 14/);
  assert.equal(p.layers.length,0);
  assert.ok((await tasks.run(approve,p.env)).ok);
  assert.equal(p.layers.length,1);
  await p.say('explain outcome marker 2',/Drawing 1.*Start 2 at 14/s);
  await p.say('walk me through that outcome',/cumulative -4/);
  await p.say('box that outcome',/2 → 3/);
  assert.equal(p.layers.length,1);
});
test('reopen the original measured candles and inspect a shared first touch',async()=>{
  const p=await outcomes();
  await p.ask('try two bars later');
  await p.ask('which came first 10 or 12?');
  await p.ask('mark first touches');
  await p.ask('approve drawing');
  p.setNow(122000);
  await p.say('list outcome markers',/expired/);
  await p.say('review last outcome drawing',/Drawing 1.*Levels 10 and 12/s);
  await p.say('which markers overlap?',/1 shared point.*starts 1, 2/s);
  await p.say('first outcome marker',/lower first.*10 at candle 3.*no touch at 12/s);
  await p.say('next first touch marker',/Marker 2 of 2.*Start 2/s);
  await p.say('explain outcome marker 99',/kept the selection/);
  await p.say('previous outcome marker',/Start 1/);
  p.bars.at(-2).low--;
  await p.say('review outcome drawing 1',/saved candles changed/);
});
test('compare using actual time, preserve focus and report differing horizons',async()=>{
  const p=await outcomes();
  await p.ask('mark all outcomes');
  await p.ask('approve drawing');
  await p.ask('try two bars later');
  await p.ask('connect all outcomes');
  await p.ask('approve drawing');
  await p.say('compare outcome drawings one and two',/2 shared starts.*Changed closing direction.*1 → 1.*unchanged → lower.*different horizons/s);
  await p.say('list outcome markers',/Drawing 2.*Start 1.*Start 2/s);
  await p.say('compare outcome drawings 2 and 2',/two different visible/);
  await p.say('reopen outcome drawing one',/Drawing 1.*1 candle later/s);
  await p.say('last outcome marker',/candle 3 at 10/);
});
test('page boundaries, read expiry and competing requests preserve the approved layer',async()=>{
  const p=await outcomes(35);
  await p.ask('mark all outcomes');
  await p.ask('mark next outcome page');
  await p.ask('approve drawing');
  await p.say('first outcome marker',/Start 21/);
  const old=tasks.planContext('next outcome marker',p.env);
  await p.say('last outcome marker',/Start 34/);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  await p.say('explain outcome marker 1',/No marker there/);
  await p.ask('box that outcome');
  await p.say('review outcome drawing 1',/cancel the current preview/);
  p.setNow(31001);
  await p.say('review outcome drawing 1',/page 2 of 2/);
  assert.equal(p.layers.length,1);
});
