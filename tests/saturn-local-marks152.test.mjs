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
async function corrected(){
  const p=chart();
  await p.say('did price close above 13 over ten candles?',/2 of 10 matched/);
  await p.say('no, I meant below',/8 of 10 matched/);
  return p;
}
test('explain each changed marker before and after approval',async()=>{
  const p=await corrected();
  await p.say('mark changed matches',/Preview.*10 of 10.*Candles 1, 2/s);
  await p.say('explain price marker 1',/Previous.*matched.*Current.*did not match/s);
  assert.equal(p.layers.length,0);
  assert.ok((await p.ask('approve drawing')).ok);
  assert.equal(p.layers.length,1);
  await p.say('explain price marker 3',/Previous.*did not match.*Current.*matched/s);
});
test('replacements invalidate old approvals even for an empty replacement',async()=>{
  const p=await corrected();
  await p.say('mark first two added matches',/Candles 3, 4\./);
  const old=tasks.planContext('approve drawing',p.env);
  await p.say('mark lost matches',/Candles 1, 2\./);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  await p.say('mark all shared matches',/No shared matches/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,0);
});
test('page inquiries and edge navigation preserve the selection',async()=>{
  const p=chart();
  await p.say('did price close above 1 over 35 candles?',/35 of 35/);
  await p.say('mark all price matches',/page 1 of 2/);
  await p.say('show next marker page',/page 2 of 2.*No preview changed/s);
  await p.say('review marker preview',/page 1 of 2/);
  await p.say('mark next marker page',/Candles 31, 32, 33, 34, 35/);
  await p.say('mark next marker page',/unchanged/);
  await p.say('mark last two price matches',/Candles 34, 35/);
  await p.say('mark previous marker page',/limited selection/);
  await p.say('cancel preview',/Price markers cancelled/);
  assert.equal(p.layers.length,0);
});
test('stale or revised evidence cannot authorize attaching a layer',async()=>{
  for(const change of ['before','during','expired']){
    const p=await corrected();
    await p.say('mark combined matches',/10 of 10/);
    if(change==='before')p.bars.at(-2).high++;
    if(change==='during')p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars.at(-2).high++;};
    if(change==='expired')p.setNow(31000);
    await p.ask('approve drawing');
    assert.equal(p.layers.length,0);
  }
});
