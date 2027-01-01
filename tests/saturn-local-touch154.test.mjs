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
test('mark the touched level on the actual candle and retain starting numbers',async()=>{
  const p=await outcomes();
  await p.ask('try two bars later');
  await p.say('which came first fourteen or ten?',/lower first 1, upper first 1/);
  await p.say('mark first touches',/Start → touch 1 → 2, 2 → 3/);
  await p.say('mark lower first touches?',/1 of 1.*No preview changed/s);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
  const ops=render(p);
  assert.ok(ops.some(([k,x,y])=>k==='arc'&&x===191&&y===86));
  assert.ok(ops.some(([k,x,y])=>k==='arc'&&x===192&&y===90));
  await p.say('show upper first outcomes',/Starting candle 1/);
  await p.say('mark that first touch',/1 of 1 selected.*1 → 2/s);
});
test('ambiguous levels share a candle without assigning an order',async()=>{
  const p=await outcomes();
  await p.ask('which came first 9 or 11?');
  await p.say('mark ambiguous first touches',/1 of 1 ambiguous.*order unknown.*2 → 3/s);
  await p.ask('approve drawing');
  const ops=render(p);
  assert.deepEqual(ops.filter(([k])=>k==='arc').map(x=>x.slice(1,3)),[[192,91],[192,89]]);
  await p.say('box untouched outcomes',/1 of 1 untouched.*1 → 2/s);
  await p.say('cancel outcome preview',/cancelled/);
});
test('correction history retains the selected start and isolates hypothetical edits',async()=>{
  const p=await outcomes();
  await p.ask('which came first 10 or 14?');
  await p.ask('show upper first outcomes');
  await p.say('what if the upper level were eleven?',/Hypothetical.*2 changed categories/s);
  await p.say('change the upper level to eleven',/Selected start 1.*untouched/s);
  await p.say('which touches changed?',/Compared with 10 and 14.*2 changed categories/s);
  await p.say('undo touch change',/at 10 and 14/);
  await p.say('redo touch change?',/Hypothetical/);
  await p.say('set the lower level to 15',/kept the saved levels/);
  await p.say('change the upper level to 13',/at 10 and 13/);
  await p.say('redo touch change',/No touch change/);
});
test('reject a stale marker approval and avoid reinterpreting a band correction',async()=>{
  const p=await outcomes();
  await p.ask('which came first 10 or 14?');
  await p.ask('mark first touches');
  p.bars.at(-2).high++;
  await p.ask('approve drawing');
  assert.equal(p.layers.length,0);
  const z=chart();
  await z.ask('check the zone 12 to 14 over ten candles');
  await z.say('change the lower price to eleven',/Band 11 to 14/);
});
