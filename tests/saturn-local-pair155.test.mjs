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
async function draw(p,q){
  await p.say(q,/Preview/);
  assert.ok((await p.ask('approve drawing')).ok);
}
async function horizons(){
  const p=await outcomes();
  await draw(p,'mark all outcomes');
  await p.say('try two bars later',/2 lower/);
  await draw(p,'connect all outcomes');
  await p.say('compare outcome drawings one and two',/2 shared starts/);
  return p;
}
test('explain the extra closes and switch between the two actual marker sources',async()=>{
  const p=await horizons();
  await p.say('first changed start',/second minus first.*-4.*First change from unchanged.*at 10/s);
  await p.say('why did it change?',/longer window adds 1 candle/);
  await p.say('next changed start',/kept the current selection/);
  await p.say('open the second side',/Selected start 1 on drawing 2/);
  await p.say('walk me through that outcome',/Candle 3.*cumulative -4/s);
  await p.say('open the first side',/Selected start 1 on drawing 1/);
  await p.say('current outcome marker',/Start 1 at 14.*candle 2/s);
  await p.say('first unchanged start',/Every additional close stayed lower/);
  assert.equal(p.layers.length,2);
});
test('preserve timestamp across reversal and explain numbered starts',async()=>{
  const p=await horizons();
  await p.say('which start changed most?',/Largest absolute difference/);
  await p.say('reverse the outcome comparison',/Drawing 2.*Drawing 1/s);
  await p.say('current compared start',/second minus first\) 4/);
  await p.say('inspect right label two',/Drawing 1.*start 2 at 14/s);
  await p.say('inspect left label 99',/kept the current selection/);
  await p.say('previous shared start',/start 1 at 14/);
});
test('missing outcomes distinguish directional filters from incomplete evidence',async()=>{
  const p=await outcomes();
  await draw(p,'mark all outcomes');
  await draw(p,'connect lower outcomes');
  await p.say('compare outcome drawings 1 and 2',/1 only on drawing 1/);
  await p.say('first unmatched start',/drawing kept lower outcomes/);
  await p.say('open the right side',/missing from drawing 2/);
  await p.say('open the left side',/Selected start 1/);
  const other=await outcomes(10);
  await draw(other,'mark all outcomes');
  await other.ask('try nine bars later');
  await draw(other,'mark all outcomes');
  await other.ask('compare outcome drawings 1 and 2');
  await other.say('first left only start',/Too few later closed candles after 2/);
});
test('tell a marker on another page apart from a failed match',async()=>{
  const p=await outcomes(35);
  await draw(p,'mark all outcomes');
  await draw(p,'mark next outcome page');
  await p.say('compare outcome drawings 1 and 2',/0 shared starts/);
  await p.say('first right only start',/Candle 21 belongs on page 2/);
  await p.say('first left only start',/Candle 1 belongs on page 1/);
  await p.say('next compared start',/Candle 2 belongs on page 1/);
});
test('reject stale turns, revised candles and expired follow-ups',async()=>{
  const p=await horizons();
  const stale=tasks.planContext('first shared start',p.env);
  await p.ask('last shared start');
  assert.equal((await tasks.run(stale,p.env)).ok,false);
  p.bars.at(-2).high++;
  await p.say('first shared start',/saved candles or chart changed/);
  p.setNow(121001);
  await p.say('next shared start',/comparison expired/);
});
