import fs from 'node:fs';
import assert from 'node:assert/strict';
import {combine} from './cross.mjs';
const years=Array.from({length:7},(_,i)=>2020+i);
const data=years.map(y=>['gold','nasdaq'].map(m=>JSON.parse(fs.readFileSync('periods-'+m+'-'+y+'.json'))));
assert.equal(new Set(data.flat().map(x=>x.vix)).size,1);

// Maintain the same underlying opportunities for every policy, even when paused.
function annotate(groups,mult){
  const closed=groups.flat().filter(x=>x.net!=null).sort((a,b)=>a.end-b.end||a.id.localeCompare(b.id));
  const history=new Map();
  let i=0;
  const keys=x=>[x.market,x.rule+'_'+x.direction,x.rule];
  return groups.map(rows=>[...rows].sort((a,b)=>a.t-b.t).map(x=>{
    while(i<closed.length&&closed[i].end<x.t){
      const y=closed[i++];
      assert.ok(y.end>=y.t);
      for(const k of keys(y)){
        const h=history.get(k)||[];
        h.push(y.net-(mult-1)*y.cost);
        if(h.length>80)h.shift();
        history.set(k,h);
      }
    }
    const sums=keys(x).map(k=>{
      const h=history.get(k)||[];
      return Object.fromEntries([10,15,20,30,40,60,80].map(n=>[n,h.length<n?null:h.slice(-n).reduce((a,b)=>a+b,0)]));
    });
    return {...x,sums};
  }));
}



function allowed(mask,x){
  const f=x.f;
  if((mask&1)&&f.london>=-30&&f.london<30)return false;
  if((mask&2)&&x.market==='nasdaq'&&f.own3>0&&f.other3<0)return false;
  if((mask&4)&&f.vol>2.5)return false;
  return true;
}
const names=['sweep','L','N','LN','V','LV','NV','LNV'];
function measure(groups,m,a=[]){
  const v=combine(groups,1,a),p=m===1?v.ordinary:v.double;
  return [v.n,p.net,p.dd];
}
const round=x=>+x.toFixed(5);

const groups=data.map(pair=>pair.flatMap((s,i)=>s.books[i?'base':'stoch_21_90'].map(j=>s.rows[j]).filter(x=>i||x.hour!==6)));
for(const market of ['gold','nasdaq'])assert.ok(groups[0].filter(x=>x.net!=null&&x.market===market).length>=20);
const selected=annotate(groups,1).slice(1).map(xs=>xs.filter(x=>!(x.sums[0][20]<0)&&!(x.f['12_6']>=2)&&allowed(7,x)));
const accepted=[],metrics=measure(selected,1,accepted);
assert.deepEqual(metrics,[2175,405.522,21.49753]);
const exporting=process.argv.includes('--export-v3-volume');
const combined=process.argv.includes('--export-v3-combined');
const rows=combined?(await import('./combined.mjs')).combined(selected,data):exporting?(await import('./trend-volume.mjs')).review(selected,data,true):accepted;
const ids=new Set();
const records=rows.map(x=>{
  const t=x.record;
  assert.ok(t&&t.t===x.t&&t.endT+300===x.end&&Number.isFinite(t.exit)&&Number.isFinite(t.target)&&Math.abs(t.R-x.cost-x.net)<1e-8);
  assert.ok(!ids.has(t.id));ids.add(t.id);
  return t;
});
const payload={v:3,desk:'obsidian',since:Date.UTC(2021,0,1)/1000,at:'2026-12-19T00:00:00Z',through:Date.UTC(2026,11,19)/1000-1,markets:['xau','nas100'],records};
const output=combined?'v3-combined.json':exporting?'v3-volume.json':'v3.json';
fs.writeFileSync(output,JSON.stringify(payload));
assert.ok(records.every(x=>x.log?.length));
console.log('Verified export',output,fs.statSync(output).size,records.length);
if (process.argv.includes('--desk-audit')) (await import('./desk-audit.mjs')).audit(selected);
if (process.argv.includes('--daily-context')) (await import('./daily-context.mjs')).dailyAudit(selected);
if (process.argv.includes('--intraday')) (await import('./intraday.mjs')).intraday(selected);
if (process.argv.includes('--indicator-review')) (await import('./indicator-review.mjs')).review(data,annotate,allowed);
if (process.argv.includes('--allocation')) (await import('./allocation.mjs')).allocationReview(selected,data);
if (process.argv.includes('--ema-review')) {
  const {emaReview}=await import('./ema-review.mjs');
  const pair=process.argv.includes('--ema-shorter')?[80,180]:process.argv.includes('--ema-longer')?[100,220]:[90,200];
  emaReview(selected,data,!process.argv.includes('--session-partials'),...pair);
}
if (process.argv.includes('--oscillators')) (await import('./oscillators.mjs')).review(selected,data);
if (process.argv.includes('--vwap')) (await import('./vwap.mjs')).review(selected,data);
if (process.argv.includes('--trend-volume')) (await import('./trend-volume.mjs')).review(selected,data);
if (process.argv.includes('--band-study')) (await import('./band-study.mjs')).study(selected,data);
if (process.argv.includes('--range-study')) (await import('./range-study.mjs')).study(selected,data);
if (process.argv.includes('--overall')) (await import('./overall.mjs')).study(selected,data);
if (process.argv.includes('--fx-study')) (await import('./fx-study.mjs')).study(selected,data);
if (process.argv.includes('--cad-slot')) (await import('./cad-slot.mjs')).study(selected,data);
if (process.argv.includes('--engulf-slot')) (await import('./engulf-slot.mjs')).study(selected,data);
if (process.argv.includes('--a77-grid')) (await import('./a77-grid.mjs')).study(selected,data);
if (process.argv.includes('--confluence-grid')) (await import('./confluence-grid.mjs')).study(selected,data);
if (process.argv.includes('--stacks')) (await import('./confluence-grid.mjs')).stacks(selected,data);
if (process.argv.includes('--stack-check')) (await import('./confluence-grid.mjs')).stacks(selected,data,true);
if (process.argv.includes('--subsets')) (await import('./subsets.mjs')).study(selected,data);
if (process.argv.includes('--thresholds')) (await import('./thresholds.mjs')).study(selected,data);
if (process.argv.includes('--residual')) (await import('./residual.mjs')).study(selected,data);
if (process.argv.includes('--residual-check')) (await import('./residual.mjs')).study(selected,data,true);
