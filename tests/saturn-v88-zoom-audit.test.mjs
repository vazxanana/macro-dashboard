import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const origin={from:1,to:50},pan={from:13,to:67};
async function page(){
  const p=historyPage();
  let view={...origin};
  p.moves=[];
  p.scale={getVisibleLogicalRange:()=>({...view}),setVisibleLogicalRange:r=>{
    view={...r};p.moves.push(view);p.onMove?.();
  }};
  p.cx.chart.timeScale=()=>p.scale;
  p.plan=q=>tasks.planContext(q,p.env);
  p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;};
  await p.ok('draw a trend line from low 5 candles ago to low 2 candles ago');
  await p.ok('approve drawing');
  for(const close of [8,10,8,10]){
    const b=p.bars.at(-1);
    Object.assign(b,{low:7,close});
    p.bars.push({...b,time:b.time+3600});
  }
  await p.ok('show trend line crosses');
  await p.ok('inspect first line event');
  return p;
}
for(const q of ['zoom to next line event','zoom to that line event']){
  test('manual pan while queued cancels '+q,async()=>{
    const p=await page(),queued=p.plan(q);
    p.scale.setVisibleLogicalRange(pan);
    const r=await tasks.run(queued,p.env);
    assert.equal(r.ok,false,r.text);
    assert.deepEqual(p.moves,[pan]);
    assert.match(await p.ok('next line event'),/event 2 of 4/);
  });
}
for(const [name,change] of Object.entries({
  'revised anchor':p=>p.bars[195].low--,
  'shifted timeline':p=>p.bars[199].time++,
  'drawing removed':p=>p.ask('undo Saturn drawing')
})){
  test('cancel focus when '+name+' during movement',async()=>{
    const p=await page();
    p.onMove=()=>{p.onMove=null;change(p);};
    const r=await p.ask('zoom to next line event');
    assert.equal(r.ok,false,r.text);
    await p.ok('restore my chart view');
    assert.deepEqual(p.moves.at(-1),origin);
  });
}
test('a pan during movement wins and preserves selection',async()=>{
  const p=await page();
  p.onMove=()=>{p.onMove=null;p.scale.setVisibleLogicalRange(pan);};
  assert.equal((await p.ask('zoom to next line event')).ok,false);
  assert.deepEqual(p.moves.at(-1),pan);
  assert.match(await p.ok('next line event'),/event 2 of 4/);
});
