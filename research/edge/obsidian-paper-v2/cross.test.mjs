import test from 'node:test';
import assert from 'node:assert/strict';
import {lookup,dollar,sweeps,windows,gates,combine,choose} from './cross.mjs';
const d=Date.UTC(2026,0,5)/1000,day=86400;
test('prior common closes only, invert dollar and expire stale data',()=>{
  const a=new Map([[d,1],[d+day,2],[d+2*day,1]]);
  const f=lookup(a,a,true);
  assert.equal(f(d+day+3600),null);
  assert.deepEqual(f(d+2*day+300),[1,-1]);
  assert.equal(f(d+8*day),null);
  const x={eurusd:1,usdjpy:1,gbpusd:1,usdcad:1,usdsek:1,usdchf:1};
  assert.ok(dollar({...x,eurusd:2})<dollar(x));
  assert.equal(gates(d,-1,[1,-1],null).diverge,true);
});
test('local session clocks',()=>{
  const summer=Date.UTC(2026,6,6)/1000;
  assert.equal(windows(summer+7*3600).london,true);
  assert.equal(windows(summer+13.5*3600).ny,true);
  assert.equal(windows(d+13.5*3600).ny,false);
  assert.equal(windows(d+14.5*3600).ny,true);
});
test('completed level, reclaim then expiry',()=>{
  const b=(time,low)=>({time,low,high:17,close:11});
  const t=d+7*day;
  const s=sweeps([b(d+4*day,10),b(t,9),b(t+3600,10)]);
  assert.deepEqual(s.get(t+300).map(x=>x.up),[true,true]);
  assert.equal(s.get(t+3900)[0].up,false);
});
test('combine simultaneous exits, release slots and count joint losses',()=>{
  const x={id:'a',market:'gold',t:1,end:3,net:-1,cost:0.1};
  const y={...x,market:'nasdaq',net:1};
  assert.equal(combine([[x,y]]).ordinary.dd,0);
  assert.equal(combine([[y,x,{...x,t:3,end:5}]],1).ordinary.net,-2);
  assert.equal(combine([[x,{...y,net:-2}]]).bothLossDays,1);
  assert.throws(()=>choose([{}]),/Two training/);
});

import {pause} from './cross.mjs';
test('no same-day leakage, isolated markets and re-entry via shadow results',()=>{
  const row=(id,t,net,market='gold')=>({id,t,end:t+60,net,market});
  const groups=[[row('a',d,-2),row('b',d+120,-1)],[row('c',d+day,4),row('d',d+day,1,'nasdaq'),row('e',d+2*day,1)]];
  assert.deepEqual(pause(groups,2).flat().map(x=>x.id),['a','b','d','e']);
});
