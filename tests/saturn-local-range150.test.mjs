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
test('extend original levels across the completed scan while leaving later prices out of the box',async()=>{
  const p=chart();
  await p.ask('scan for breakouts');
  await p.say('box that range and extend its edges',/20-candle range 8 to 13.*Lower edge 8.*Upper edge 13.*Dashed upper and lower/s);
  assert.equal(p.layers.length,0);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
  const ops=[];
  const context={};
  for(const k of ['save','restore','clip','rect','beginPath','fillRect','moveTo','lineTo','fillText','stroke','fill','setLineDash'])
    context[k]=(...args)=>ops.push([k,...args]);
  p.layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:fn=>fn({context,mediaSize:{width:500,height:200}})});
  for(const y of [87,92])assert.ok(ops.some(([op,x,v])=>op==='lineTo'&&x===199&&v===y));
  assert.ok(!ops.some(([op,x])=>op==='lineTo'&&x===200));
});
test('edge corrections, hypothetical edits and approval stay bound to one range',async()=>{
  const p=chart();
  await p.ask('scan for breakouts');
  await p.say('mark the range high',/Dashed upper edge/);
  const old=tasks.planContext('approve drawing',p.env);
  await p.say('extend the midpoint',/Dashed midpoint/);
  await p.say('project the lower edge?',/Dashed lower edge.*unchanged/);
  await p.say('review preview',/Dashed midpoint/);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  await p.say('undo preview edit',/Dashed upper edge/);
  await p.say('redo preview edit',/Dashed midpoint/);
  await p.say('remove the projection',/Preview/);
  await p.say('use a channel instead',/High and low channel/);
  await p.say('extend both edges',/Switch to a box first/);
  assert.equal(p.layers.length,0);
});
test('prior range candle positions survive later closes and select tied boundaries by order',async()=>{
  const p=chart();
  p.bars.at(-12).high=13;
  await p.ask('scan for breakouts');
  p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
  await p.say('mark the first candle that set the range high',/candle 7 within.*Later candles excluded/s);
  await p.say('mark the last candle that set the range high',/candle 20 within/);
  await p.say('use the whole range',/candles 1 to 20 within/);
  await p.say('keep the first five candles',/candles 1 to 5 within/);
  await p.say('use the bodies instead',/Body range/);
});
test('baseline changes and observed candle corrections invalidate the pending projection',async()=>{
  for(const n of [-25,-10]){
    const p=chart();
    await p.ask('scan for breakouts');
    await p.say('box that range?',/No drawing was queued/);
    await p.say('project the range levels',/Dashed upper and lower/);
    p.bars.at(n).high++;
    assert.equal((await p.ask('approve drawing')).ok,false);
    assert.equal(p.layers.length,0);
  }
});
