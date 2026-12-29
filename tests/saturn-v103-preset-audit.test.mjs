import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const pair='compare RSI presets A and B',load='apply RSI preset A';
async function sample(){
  const p=historyPage();
  p.bars.splice(7);
  p.bars.forEach((b,i)=>Object.assign(b,{open:i===5?9:i%2?12:10,close:i%2?12:10,low:8,high:15}));
  p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;};
  for(const q of ['SMA 2 of RSI 2 on close','save RSI as A','SMA 2 of RSI 2 on open','save RSI as B'])await p.ok(q);
  return p;
}
test('both inputs refer to the selected historical agreement until a new window or refresh',async()=>{
  const p=await sample();
  await p.ok(pair);
  await p.ok('when did they last agree');
  for(let i=0;i<2;i++)assert.match(await p.ok('show both inputs'),/Last agreement .*\nA .*input 10, RSI 37.5, average 56.25.*\nB .*input 10, RSI 37.5, average 56.25/);
  await p.ok('compare them over the last 1 bar');
  assert.match(await p.ok('show both inputs'),/Latest .*\nA .*input 12.*\nB .*input 9/);
});
for(const [name,change] of Object.entries({
  'completed price revised':p=>p.bars[4].close=11,
  'new close':p=>p.bars.push({...p.bars.at(-1),time:p.bars.at(-1).time+3600}),
  'request expired':p=>p.setNow(61000),
  'clock rollback':p=>p.setNow(999)
}))test('queued apply cannot silently change its sample after '+name,async()=>{
  const p=await sample(),step=tasks.planContext(load,p.env);
  change(p);
  const r=await tasks.run(step,p.env);
  assert.equal(r.ok,false,r.text);
  assert.match(await p.ok(load),/Applied .*on close/);
});
test('forming ticks still allow the prepared application',async()=>{
  const p=await sample(),step=tasks.planContext(load,p.env);
  p.bars.at(-1).close=11;
  const r=await tasks.run(step,p.env);
  assert.ok(r.ok,r.text);
  assert.match(r.text,/RSI 68.75, average 53.125/);
});
