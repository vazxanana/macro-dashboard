import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const req = createRequire(import.meta.url);
const S = req('../assets/cp-strategy.js');
const T = req('../api/tester.js');
const bars = (n, fn) => Array.from({length:n},(_,i)=>{
  const close = fn(i);
  return {time:i*900,open:close,high:close+.1,low:close-.1,close};
});
test('higher EMA is available at close, never at the parent open',()=>{
  const b = bars(96,i=>100+i);
  const d = S.trendDirections(b,900,3600);
  assert.ok(d.slice(0,79).every(v=>v===0));
  assert.equal(d[79],1);
  b[83].close=1;
  const changed = S.trendDirections(b,900,3600);
  assert.deepEqual(changed.slice(0,83),d.slice(0,83));
  assert.equal(changed[83],-1);
  const gap = S.trendDirections(b.filter((_,i)=>i!==81),900,3600);
  assert.equal(gap[82],0);
  assert.equal(gap[85],0);
  assert.equal(gap[86],1);
  assert.throws(()=>S.trendDirections(b,3600,3600));
});
test('saved filter persists, applies to external signals and rejects wrong charts',()=>{
  const b = bars(120,i=>100+i*.2);
  const spec={rule:'signals',baseSec:900,trendSec:3600};
  const stored=T.cleanSpec(spec);
  assert.equal(stored.trendSec,3600);
  assert.equal(T.cleanSpec({...spec,baseSec:3600}),null);
  const sig=b.map((_,i)=>i===80?-1:i===95?1:0);
  const r=S.run(b,stored,sig);
  assert.equal(r.trades.length,1);
  assert.equal(r.trades[0].i,96);
  assert.ok(S.run(b,{...spec,baseSec:300},sig).error);
});
test('discovery does not inspect holdout prices, enforces limits and permits no winners',()=>{
  const quiet=bars(1200,()=>100);
  assert.equal(S.discover(quiet,{}).rows.length,0);
  assert.ok(S.discover(quiet.slice(0,100),{}).error);
  assert.ok(S.discover(new Array(20001),{}).error);
  const b = bars(6000,i=>100+Math.sin(i/12)*8);
  const result=S.discover(b,{});
  assert.equal(result.tried,(Object.keys(S.RULES).length-2)*3);   // every rule but pasted signals and the 1-minute sequence
  assert.ok(result.tCrit>3,'the bar rises with the number of tries');
  assert.ok(result.rows.every(x=>x.clears===(x.t>=result.tCrit)));
  assert.ok(result.rows.length>0);
  assert.ok(result.rows.every(x=>x.n>=30 && x.means.every(m=>m>0)));
  for(let i=result.cut;i<b.length;i++) Object.defineProperty(b,i,{get(){throw Error('holdout read');}});
  assert.deepEqual(S.discover(b,{}),result);
});

test('walk forward freezes each pick before validation and never touches the final reserve',()=>{
  const b=bars(6000,i=>100+Math.sin(i/12)*8);
  const spec={rule:'donch',p:{n:7},oos:30};
  const r=S.walkForward(b,spec);
  assert.equal(r.folds.length,3);
  assert.ok(r.folds[0].pick);
  assert.equal(r.folds[2].end,r.cut);
  for(let i=r.cut;i<b.length;i++) Object.defineProperty(b,i,{get(){throw Error('holdout read');}});
  assert.deepEqual(S.walkForward(b,spec),r);
  for(let i=r.folds[0].start;i<r.folds[0].end;i++) b[i]={...b[i],high:110,low:90,open:100,close:100};
  assert.deepEqual(S.walkForward(b,spec).folds[0].pick,r.folds[0].pick);
});
