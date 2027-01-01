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
async function bandPage(gap=false){
  const p=chart();
  const rows=p.bars.slice(-11);
  for(const [i,c] of [10,12,13,16,10,15,12,14,10,9].entries()){
    Object.assign(rows[i],{open:c,low:c-1,high:c+1,close:c});
  }
  if(gap)for(const b of rows.slice(6))b.time+=3600;
  await p.ask('scan for breakouts');
  return p;
}
test('a fixed band draws at the requested prices rather than the candle extremes',async()=>{
  const p=await bandPage();
  await p.ask('check the zone 14 to 12');
  await p.say('draw that band over the visit and extend its edges',/candles 2 to 3.*Fixed band 12 to 14.*Dashed upper and lower/s);
  assert.equal(p.layers.length,0);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,1);
  const ops=[],context={};
  for(const k of ['save','restore','clip','rect','beginPath','fillRect','moveTo','lineTo','fillText','stroke','fill','setLineDash'])
    context[k]=(...args)=>ops.push([k,...args]);
  p.layers[0].paneViews()[0].renderer().draw({useMediaCoordinateSpace:fn=>fn({context,mediaSize:{width:500,height:200}})});
  assert.ok(ops.some(([op,x,y,w,h])=>op==='rect'&&y===86&&h===2));
  for(const y of [86,88])assert.ok(ops.some(([op,x,v])=>op==='lineTo'&&x===199&&v===y));
  assert.ok(!ops.some(([op,x])=>op==='lineTo'&&x===200));
});
test('fixed edge revisions preserve the time selection and old approval cannot apply a new price',async()=>{
  const p=await bandPage();
  await p.ask('check the zone 12 to 14');
  await p.say('draw that zone',/Fixed band 12 to 14.*5 of 10 candles/s);
  const old=tasks.planContext('approve drawing',p.env);
  await p.say('set the upper edge to 13.5',/Fixed band 12 to 13.5/);
  await p.say('move the bottom to 12.5',/Fixed band 12.5 to 13.5/);
  await p.say('what changed in this preview?',/12 to 13.5.*12.5 to 13.5/);
  assert.equal((await tasks.run(old,p.env)).ok,false);
  await p.say('use the candle ranges instead',/Full range/);
  await p.say('undo preview edit',/Fixed band 12.5 to 13.5/);
  await p.say('restore the original prices',/Fixed band 12 to 14/);
  await p.say('change the band to 11.5 through 13.5',/Fixed band 11.5 to 13.5/);
  await p.say('undo preview edit',/Fixed band 12 to 14/);
  await p.say('keep the first three candles',/candles 1 to 3.*Fixed band 12 to 14/s);
});
test('hypothetical invalid edits leave the draft alone but invalid commands retire it',async()=>{
  const p=await bandPage();
  await p.ask('check the zone 12 to 14');
  await p.say('draw that band?',/No drawing was queued/);
  await p.ask('draw that band');
  await p.say('set upper to 11?',/Preview unchanged/);
  await p.say('review preview',/Fixed band 12 to 14/);
  await p.say('set upper to 11',/Preview cancelled/);
  await p.ask('approve drawing');
  assert.equal(p.layers.length,0);
});
test('unvisited prices remain drawable across the scan without claiming a touch',async()=>{
  const p=await bandPage();
  await p.ask('check the band 24 to 25');
  await p.say('draw that band over the visit',/No selected visit/);
  await p.say('draw that band across the full scan',/Fixed band 24 to 25.*0 of 10/s);
  p.bars.at(-3).high++;
  assert.equal((await p.ask('approve drawing')).ok,false);
  assert.equal(p.layers.length,0);
});
