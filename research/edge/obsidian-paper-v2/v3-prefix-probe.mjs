// Offline timing diagnostic. No broker imports, orders or runtime changes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {obsidianTrades,OBS_RR} from '../../../council/edge-desks-2.mjs';
const from=Date.UTC(2026,11,1)/1000,to=Date.UTC(2026,11,19)/1000;const step=300;
const roots=process.argv.slice(2);
assert.equal(roots.length,2,'Pass archive and raw candle directories');
const read=(root,file)=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const round=x=>+x.toFixed(7);
for(const [market,sym,types] of [['gold','xau',['g1','g2','g3']],['nasdaq','nas100',['f1','l8','l9','m1']]]){
  const raw=read(roots[1],sym+'.json');
  const frozen=read(roots[0],'ema-'+market+'.json').closes.filter(r=>r[0]>=raw[0]?.time&&r[0]<=raw.at(-1)?.time);
  assert.deepEqual(raw.map(b=>[b.time,b.close,b.high,b.low,b.volume]),frozen);
  const items=read(roots[0],'periods-'+market+'-2026.json').rows
    .filter(x=>x.t>=from&&x.t<to&&x.record&&types.includes(x.rule));
  const saved={...OBS_RR}; if(sym==='xau')OBS_RR.g1=OBS_RR.g3=6;
  function run(bars,live5){return obsidianTrades({'5m':bars,live5},{from,market:sym});}
  function eq(a,b){return a&&[a.side,a.t,a.entry,a.stop,a.target].map(round).join(',')===[b.side,b.t,b.entry,b.stop,b.target].map(round).join(',');}
  const batch=new Map(run(raw).map(r=>[r.id,r]));
  const at=new Map(raw.map((r,i)=>[r.time,i]));
  const counts={},examples=[];
  for(const x of items){
    const c=counts[x.rule]??={n:0,matchBatch:0,matchOpeningTick:0,matchAfterBar:0,matchWithinThree:0};
    c.n++;
    if(!eq(batch.get(x.id),x.record))continue;
    c.matchBatch++;
    const i=at.get(x.t); assert.ok(i>0);
    const prior=raw.slice(0,i), actual=raw[i], p=actual.open;
    const opening={time:actual.time,open:p,high:p,low:p,close:p};
    const lookup=(past,forming)=>run(past,forming).find(r=>r.id===x.id);
    const zero=lookup(prior,opening), five=lookup(raw.slice(0,i+1));
    if(eq(zero,x.record))c.matchOpeningTick++;
    if(eq(five,x.record))c.matchAfterBar++;
    if(eq(zero,x.record)||eq(five,x.record)||[2,3].some(n=>eq(lookup(raw.slice(0,i+n)),x.record)))c.matchWithinThree++;
    if(!eq(zero,x.record)&&(!eq(five,x.record)||examples.length<4))examples.push({
      rule:x.rule,barClose:!!eq(five,x.record),time:new Date(x.t*1000).toISOString(),
      signalAt:new Date(x.record.log[0].t*1000).toISOString(),previousGapSec:actual.time-raw[i-1].time,
      rawFoundAtOpen:!!zero,rawFoundAtClose:!!five
    });
  }
  Object.assign(OBS_RR,saved);
  console.log(JSON.stringify({market,counts,examples}));
}
