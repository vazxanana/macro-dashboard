// The V3 opening reads the same year of candles twice within a second: once closed, once with the new price. The second read reuses
// the first one's indicators (prepKept in research/edge/auto-researcher/engine.mjs). It must give exactly what a full read gives.
import test from 'node:test';
import assert from 'node:assert/strict';
import {obsidianTrades} from '../council/edge-desks-2.mjs';
import {prepKept,toArrays,zones,atr,struct7} from '../research/edge/auto-researcher/engine.mjs';
import {rng} from '../research/edge/auto-researcher/engine.mjs';

const START=Date.UTC(2026,2,2)/1000;
function series(n,price,seed){
  const r=rng(seed), out=[];let p=price;
  for(let i=0;i<n;i++){const o=p,c=o*(1+(r()-.5)*.002),h=Math.max(o,c)*(1+r()*.0006),l=Math.min(o,c)*(1-r()*.0006);
    out.push({time:START+i*300,open:o,high:h,low:l,close:c,volume:10,complete:true});p=c;}
  return out;
}
let cold=0;
const fresh=async()=>(await import('../council/edge-desks-2.mjs?cold='+(++cold))).obsidianTrades;   // a module that has kept nothing yet
// Openings that carry an entry, on every five-minute step of the half hour: at its start the 30-minute series does not grow by a
// candle, and a first version of this reuse lost entries exactly there.
for(const [market,price,seed] of [['xau',2700,3],['nas100',22000,8]])test('a read that reuses the closed candles equals a full read: '+market,async()=>{
  const all=series(9000,price,seed), o={from:all[3100].time,market,v3:market!=='xau'}, at=new Map(all.map((b,i)=>[b.time,i])), picks=new Map();
  for(const r of (await fresh())({'5m':all},o)){const k=r.kind+':'+r.t%1800/300;if(!picks.has(k))picks.set(k,at.get(r.t));}
  let live=0;const steps=new Set();
  for(const n of [...new Set([...picks.values(),8000,8001])].sort((x,y)=>x-y)){
    const closed=all.slice(0,n), px=all[n].open, live5={time:all[n].time,open:px,high:px,low:px,close:px};
    obsidianTrades({'5m':closed},o);   // what the wait before the price does
    const a=obsidianTrades({'5m':closed,live5},o), full=(await fresh())({'5m':closed,live5},o);
    assert.deepEqual(a,full);
    const now=a.filter(r=>r.t===all[n].time);live+=now.length;for(const r of now)steps.add(r.t%1800/300);
  }
  assert.ok(live>(market==='xau'?2:8)&&(market==='xau'||steps.has(0)));
});
test('a changed candle is never read from memory, and the forming one carries no signal of its own',()=>{
  const bars=series(900,100,3).map(b=>({t:b.time,o:b.open,h:b.high,l:b.low,c:b.close})), kept=new Map();
  const D=prepKept(kept,'k',toArrays(bars),'xau');zones(D,12);atr(D);struct7(D,2);
  assert.equal(prepKept(kept,'k',toArrays(bars),'xau'),D);
  const more=[...bars,{t:bars.at(-1).t+300,o:1,h:1,l:1,c:1}], L=prepKept(kept,'k',toArrays(more),'xau',true);
  assert.deepEqual(Object.keys(L.ind).sort(),['atr14','zn12']);assert.ok(Number.isNaN(L.ind.atr14.at(-1)));assert.equal(L.ind.zn12.ef.at(-1),0);
  assert.equal(kept.get('k'),D);
  assert.equal(prepKept(kept,'k',toArrays(bars),'xau',true),D);   // nothing new in the series: every candle in it is a closed one
  const moved=bars.map((b,i)=>i===400?{...b,c:b.c+.01}:b);
  assert.deepEqual(Object.keys(prepKept(kept,'k',toArrays(moved),'xau').ind),[]);
});
