// Offline independent comparison. The frozen release is opened only to assert the result,
// not passed to the completed-candle strategy-state builder.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseVix} from './indicators.mjs';
import {reproduceBaseRows,buildCompletedV3Book,makeCausalModelLoader} from './v3-causal-book.mjs';
import {evaluateFreshMarketOpen} from './v3-combined-market-open.mjs';
import {validate} from './gold.mjs';
const [raw,reference,mode] = process.argv.slice(2);
assert.ok(raw&&reference);
const read=(dir,n)=>JSON.parse(fs.readFileSync(path.join(dir,n),'utf8'));
const vixFull=parseVix(fs.readFileSync(path.join(reference,'vix.csv'),'utf8'));
const markets={gold:'xau',nasdaq:'nas100'};
const original={}, merged={};
for(const [key,sym] of Object.entries(markets))for(const y of [2026,2025]){
  const bars=read(raw,sym+'-'+y+'.json');
  const periods=read(reference,'periods-'+key+'-'+y+'.json');
  assert.equal(validate(bars,Date.UTC(y-1,11,1)/1000,(y===2026?Date.UTC(2026,11,19):Date.UTC(y+1,0,1))/1000).sha256,periods.hash);
  const rows=bars.map(x=>({...x,complete:true}));
  original[sym+':'+y]=rows;
  const through=rows.at(-1).time+300, vix=new Map([...vixFull].filter(([d])=>Date.parse(d)/1000+86400<=through));
  const rebuilt=reproduceBaseRows({market:key,bars:rows,from:Date.UTC(y,0,1)/1000,through,vix});
  const expected=periods.books[key==='gold'?'stoch_21_90':'base'].map(i=>periods.rows[i]);
  const shape=r=>[r.id,r.t,Number.isFinite(r.end)?r.end:null,r.net];
  assert.deepEqual(rebuilt.map(shape),expected.map(shape),key+' '+y+' base book');
  console.log(key,y,rebuilt.length,'base rows verified');
}
for(const sym of Object.values(markets)){
  const map=new Map();
  for(const b of [...original[sym+':2025'],...original[sym+':2026']]){
    if(map.has(b.time))assert.deepEqual(map.get(b.time),b);
    map.set(b.time,b);
  }
  merged[sym]=[...map.values()];
}
const a=new Map(read(reference,'daily-nas100.json').rows.map(x=>[x[0],x[4]])),
 b=new Map(read(reference,'daily-spx500.json').rows.map(x=>[x[0],x[4]]));
const daily=[...a].filter(([t,p])=>p>0&&b.get(t)>0&&![0,6].includes(new Date(t*1000).getUTCDay()))
  .map(([t,p])=>[t,p,b.get(t)]).sort((a,b)=>a[0]-b[0]);
const accepted=read(reference,'v3-combined.json').records;
const december=accepted.filter(x=>x.t>=Date.UTC(2026,11,1)/1000);
const samples=mode==='all'?december:december.filter((x,i)=>[2,4,13,22].includes(i));
const metrics={cases:0,books:0,matchingSlots:0,matchingCandidates:0,truncatedCandidates:0,failures:[]};
for(const trade of samples){
  const t=trade.t, vix=new Map([...vixFull].filter(([d])=>Date.parse(d)/1000+86400<=t));
  const history=Object.fromEntries(Object.entries(merged).map(([s,x])=>[s,x.filter(b=>b.time<t)]));
  metrics.cases++;
  const start=performance.now();
  const model=buildCompletedV3Book({history,vix,nasdaqSpx:daily.filter(x=>x[0]+86400<=t),through:t});
  if(model.state!=='completed-book'){metrics.failures.push([trade.id,model.reason]);continue;}
  metrics.books++;
  const older=accepted.filter(x=>x.t<t), prior=older.filter(x=>x.endT+300<=t).sort((a,b)=>b.endT-a.endT)[0];
  const referencePaper={through:t,open:older.some(x=>x.endT+300>t),lastClose:prior?
    {t:prior.endT+300,market:prior.market==='xau'?'gold':'nasdaq',direction:prior.side}:null};
  const match=JSON.stringify(referencePaper)===JSON.stringify(model.model.paper);
  if(match)metrics.matchingSlots++;else metrics.failures.push([trade.id,model.model.paper,referencePaper]);
  const frames=Object.fromEntries(Object.keys(merged).map(s=>{
    const fresh=merged[s].find(x=>x.time===t);
    return [s,{source:'OANDA',instrument:s==='xau'?'XAU_USD':'NAS100_USD',closed:history[s].slice(-3300),
      open:{time:t,price:fresh?.open,receivedAt:t*1000+25}}];
  }));
  const output=evaluateFreshMarketOpen({...model,frames,contract:{xau:{tickSize:0.01},nas100:{tickSize:0.01}},now:t*1000+50});
  const outWide=evaluateFreshMarketOpen({...model,openingHistory:undefined,frames,contract:{xau:{tickSize:0.01},nas100:{tickSize:0.01}},now:t*1000+50});
  if(outWide.state==='candidate'&&'v3-'+outWide.signal.id===trade.id)metrics.truncatedCandidates++;
  if(output.state==='candidate'&&'v3-'+output.signal.id===trade.id)metrics.matchingCandidates++;
  if(output.state==='candidate'&&'v3-'+output.signal.id!==trade.id)metrics.failures.push([trade.id,'unexpected '+output.signal.id]);
  console.log(trade.id,match,output.state,outWide.state,output.reason??null,Math.round(performance.now()-start)+'ms');
}
console.log(JSON.stringify(metrics));

// Exercise the append-only memo on successive boundaries, not just cold
// archived trade openings. Compare the visible paper state to full rebuilds.
if(mode==='all'){
  let now=0;
  const start=1796870100;
  const prefix=through=>Object.fromEntries(Object.entries(merged).map(([s,bars])=>[s,bars.filter(b=>b.time<through)]));
  const readContext=({through})=>({through,vix:new Map([...vixFull].filter(([d])=>Date.parse(d)/1000+86400<=through)),
    nasdaqSpx:daily.filter(x=>x[0]+86400<=through)});
  const load=makeCausalModelLoader({seed:prefix(start-300),clock:()=>now,readContext});
  for(const through of [start,start+300,start+600]){
    now=through*1000+80;
    const history=prefix(through);
    const frames=Object.fromEntries(Object.entries(history).map(([s,rows])=>[s,{source:'OANDA',
      instrument:s==='xau'?'XAU_USD':'NAS100_USD',closed:rows.slice(-3300),open:{time:through,receivedAt:through*1000+60}}]));
    const begin=performance.now();
    const cached=await load({revision:'043c34464cc5',frames}), warmMs=Math.round(performance.now()-begin);
    const cold=buildCompletedV3Book({history,...readContext({through})});
    assert.equal(cached.state,'completed-book',cached.reason);
    assert.equal(cold.state,'completed-book',cold.reason);
    assert.deepEqual(cached.model,cold.model);
    assert.deepEqual(cached.diagnostics,cold.diagnostics);
    console.log(JSON.stringify({checkpoint:'append-only-memo',through,warmMs,state:cold.state}));
  }
}
