import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {historyPage} from './helpers/setupHistory55.mjs';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const report='review 3-period rolling channel breaks',review='review retests after first upper break';
async function page(){
  const p=historyPage();
  p.bars.splice(9);
  const rows=[[0.15,0.2,0.1,0.15],[0.15,0.2,0.1,0.15],[0.15,0.2,0.1,0.15],
    [0.15,0.25,0.1,0.22],[0.22,0.24,0.2,0.23],[0.21,0.23,0.19,0.2],
    [0.2,0.21,0.17,0.18],[0.17,0.23,0.16,0.22]];
  rows.forEach(([open,high,low,close],i)=>Object.assign(p.bars[i],{open,high,low,close}));
  p.ok=async q=>{const r=await p.ask(q);assert.ok(r.ok,r.text);return r.text;};
  await p.ok(report);
  return p;
}
test('decimal edge and midpoint agree with the original completed-channel geometry',async()=>{
  const p=await page();
  assert.match(await p.ok('show first channel break'),/upper 0.2, midpoint 0.15, lower 0.1/);
  assert.match(await p.ok(review),/Frozen high 0.2 .*wick touches 1, boundary closes 1, failed retests 1, reclaims 1/);
});
test('queued independent report cannot silently erase a newer retest selection',async()=>{
  const p=await page();
  const queued=tasks.planContext(report,p.env);
  await p.ok(review);
  await p.ok('show first boundary close');
  const r=await tasks.run(queued,p.env);
  assert.equal(r.ok,false,r.text);
  assert.match(await p.ok('next retest event'),/bar \+3.*failed retest/);
});
test('a time gap invalidates only follow-up evidence after the gap',async()=>{
  const p=await page();
  for(const b of p.bars.slice(6))b.time+=3600;
  await p.ok(report);
  assert.match(await p.ok(review),/2 completed bars examined.*Stopped at time gap.*failed retests 0, reclaims 0/);
});
test('a precise close just below the frozen level still counts as a failure',async()=>{
  const p=await page();
  p.bars[5].close=0.199999999;
  await p.ok(report);await p.ok(review);
  assert.match(await p.ok('show first failed retest'),/bar \+2.*0.000000001 below/);
});
