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
function render(p){
  const ops=[];
  const context=new Proxy({},{get:(obj,k)=>obj[k]??((...args)=>ops.push([k,...args]))});
  p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:fn=>fn({context,mediaSize:{width:500,height:250}})});
  return ops;
}
test('highlight changed starts, preserve questions and retain comparison after approval',async()=>{
  const p=await horizons();
  await p.say('mark changed starts',/Preview.*1 changed start.*Δ1/s);
  await p.say('mark unchanged starts?',/=2.*No preview changed/s);
  await p.say('review comparison preview',/Δ1.*Approval is still pending/s);
  assert.equal(p.layers.length,2);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,3);
  assert.ok(render(p).some(([k,x,y])=>k==='arc'&&x===190&&y===86));
  await p.say('first changed start',/second minus first.*-4/);
  await p.say('box the extra candles?',/Boxes cover only.*No preview changed/s);
  await draw(p,'box the extra candles');
  assert.ok(render(p).some(([k,x,y,w,h])=>k==='strokeRect'&&y===89&&h===2));
});
test('reversing comparison keeps lines in time order and preserves start labels',async()=>{
  const p=await horizons();
  await p.ask('reverse the outcome comparison');
  await p.ask('first shared start');
  await draw(p,'connect the two closing prices');
  const ops=render(p);
  assert.ok(ops.some(([k,x,y])=>k==='moveTo'&&x===191&&y===86));
  assert.ok(ops.some(([k,x,y])=>k==='lineTo'&&x===192&&y===90));
});
test('thresholds, extremes and empty replacements invalidate older approvals',async()=>{
  const p=await horizons();
  await p.say('mark differences at least four points',/1 shared start.*Δ1/s);
  const old=tasks.planContext('approve drawing',p.env);
  await p.say('mark smallest difference',/smallest.*=2/s);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  await p.say('mark largest difference',/largest.*Δ1/s);
  await p.say('mark differences over 4',/No matching starts/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,2);
});
test('unmatched starts identify their drawing without inventing a second close',async()=>{
  const p=await outcomes();
  await draw(p,'mark lower outcomes');
  await draw(p,'mark unchanged outcomes');
  await p.say('compare outcome drawings 1 and 2',/0 shared/);
  await p.say('connect shared starts',/same horizon/);
  await p.say('mark unmatched starts',/R1.*L2/s);
  await p.say('cancel preview',/cancelled/);
  assert.equal(p.layers.length,2);
});
test('comparison deadline and candle changes during attachment invalidate drawing',async()=>{
  for(const issue of ['expiry','attach']){
    const p=await horizons();
    if(issue==='expiry')p.setNow(119000);
    await p.say('mark shared starts',issue==='expiry'?/within 2 seconds/:/Preview/);
    if(issue==='expiry')p.setNow(121001);
    else p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars.at(-2).high++;};
    await p.ask('approve drawing');
    assert.equal(p.layers.length,2);
  }
});
