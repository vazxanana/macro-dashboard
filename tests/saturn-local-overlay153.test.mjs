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
function render(p){
  const ops=[];
  const context=new Proxy({},{get:(obj,k)=>obj[k]??((...args)=>ops.push([k,...args]))});
  p.layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:fn=>fn({context,mediaSize:{width:500,height:250}})});
  return ops;
}
test('filter and draw by closing direction, then retain the selected outcome',async()=>{
  const p=await outcomes();
  await p.ask('last outcome');
  await p.say('mark unchanged outcomes',/1 → 2/);
  const old=tasks.planContext('approve drawing',p.env);
  await p.say('connect lower outcomes',/Lines join.*2 → 3/s);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  await p.say('box that outcome?',/Boxes span.*No preview changed/s);
  await p.say('review marker preview',/Lines join/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
  const ops=render(p);
  assert.ok(ops.some(([k,x,y])=>k==='lineTo'&&x===192&&y===90));
  assert.ok(ops.some(([k,s])=>k==='fillText'&&s==='↓2'));
  await p.say('walk me through that outcome',/cumulative -4/);
  await p.say('box that outcome',/Boxes span.*2 → 3/s);
  await p.ask('approve drawing');
  assert.ok(render(p).some(([k,x,y,w,h])=>k==='strokeRect'&&y===89&&h===2));
});
test('question and page edges preserve pending approval',async()=>{
  const p=await outcomes(35);
  await p.say('mark all outcomes',/20 of 34.*page 1 of 2/);
  await p.say('show next outcome page',/14 of 34.*No preview changed/s);
  await p.say('review marker preview',/page 1 of 2/);
  await p.say('mark last outcome page',/page 2 of 2/);
  await p.say('mark next outcome page',/kept the current/);
  await p.say('cancel preview',/Outcome markers cancelled/);
  assert.equal(p.layers.length,0);
});
test('compare windows and explain cumulative changes while retaining the original selection',async()=>{
  const p=await outcomes();
  await p.ask('try two bars later');
  await p.ask('first outcome');
  await p.say('compare outcomes for candles one and two',/equal.*Shared follow-up candles • 1/s);
  await p.say('explain that outcome',/Candle 2.*cumulative 0.*Candle 3.*cumulative -4/s);
  await p.ask('remove overlaps');
  await p.say('compare outcomes 1 and 2',/two different starting candles/);
});
test('replacement, changed data, and expiry invalidate approvals',async()=>{
  for(const issue of ['empty','expired','revised','during']){
    const p=await outcomes();
    await p.say('mark all outcomes',/Preview/);
    if(issue==='empty')await p.say('mark higher outcomes',/No higher/);
    if(issue==='expired')p.setNow(31000);
    if(issue==='revised')p.bars.at(-2).high++;
    if(issue==='during')p.cx.series.attachPrimitive=l=>{p.layers.push(l);p.bars.at(-2).low--;};
    await p.ask('approve drawing');
    assert.equal(p.layers.length,0);
  }
});
test('separate first range touches from ambiguous order and jump overs',async()=>{
  const p=await outcomes();
  await p.ask('try two bars later');
  await p.say('which came first 14 or 10?',/lower first 1, upper first 1, ambiguous 0, untouched 0/);
  await p.say('show upper first outcomes',/Starting candle 1.*10 .*candle 3.*14 .*candle 2/s);
  await p.say('which came first 9 or 11?',/ambiguous 2/);
  await p.say('show ambiguous outcomes',/Starting candle 1.*unknown order|unknown order.*Starting candle 1/s);
  await p.say('next touch order example',/Starting candle 2/);
  await p.say('box that outcome',/2 → 4/);
  await p.say('review outcome preview',/Approval is still pending/);
  await p.say('cancel outcome preview',/Outcome markers cancelled/);
  await p.say('which came first 12 or 12.5?',/untouched 2/);
  await p.say('explain touch order for candle 1',/no recorded touch/);
  await p.ask('try one candle later');
  await p.say('show untouched outcomes',/Give two levels first/);
  assert.equal(p.layers.length,0);
});
