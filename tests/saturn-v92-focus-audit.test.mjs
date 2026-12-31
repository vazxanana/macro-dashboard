import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');

const focus='zoom to the latest intersection',restore='restore my chart view';
async function page(){
  const p=historyPage();
  p.bars[195].close=9;
  p.bars[194].high=p.bars[197].high=11.5;
  p.moves=[];
  p.origin={from:20,to:130};
  let view={...p.origin};
  const scale={getVisibleLogicalRange:()=>({...view}),setVisibleLogicalRange:r=>{
    view={...r};p.moves.push(view);p.change?.();
  }};
  p.cx.chart.timeScale=()=>scale;
  p.scale=scale;
  p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;};
  for(const pair of ['close 5 candles ago to close 2 candles ago','high 6 candles ago to high 3 candles ago']){
    await p.ok('draw a trend line from '+pair);await p.ok('approve drawing');
  }
  for(let i=0;i<8;i++)p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600});
  await p.ok('compare trendlines 1 and 2');
  await p.ok(focus);
  return p;
}

test('restoring the chart allows another focus without an artificial manual pan',async()=>{
  const p=await page();
  const queued=tasks.planContext('focus on the latest closest gap',p.env);
  await p.ok(restore);
  assert.equal((await tasks.run(queued,p.env)).ok,false);
  assert.equal(p.moves.length,2);
  await p.ok('focus on the latest closest gap');
  await p.ok(restore);
  assert.deepEqual(p.moves.at(-1),p.origin);
});

for(const [name,change] of Object.entries({
  'replaced timestamp':p=>p.bars[35].time++,
  'hidden chart':p=>p.cx.visible=()=>false,
  'loading panel':p=>p.state.ready=false
}))test('restore cannot confirm after '+name+' while applying view',async()=>{
  const p=await page();
  p.change=()=>change(p);
  const r=await p.ask(restore);
  assert.equal(r.ok,false,r.text);
});

test('reading slopes after manually panning does not reauthorize automatic movement',async()=>{
  const p=await page(),pan={from:45,to:95};
  p.scale.setVisibleLogicalRange(pan);
  await p.ok('compare their slopes');
  const r=await p.ask(focus);
  assert.equal(r.ok,false,r.text);
  assert.deepEqual(p.moves.at(-1),pan);
  await p.ok('refresh line comparison');await p.ok(focus);await p.ok(restore);
  assert.deepEqual(p.moves.at(-1),pan);
});
