import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {download} from './indicators.mjs';
import {validate} from './gold.mjs';
import * as desks from '../../../council/edge-desks-2.mjs';
import {loadFns} from '../../../council/mosha-desk.mjs';
import {group} from '../mosha-barrier-6r/run.mjs';

const [name,year] = process.argv.slice(2);
const y = Number(year), gold = name==='gold', market = gold?'xau':'nas100';
assert.ok(['gold','nasdaq'].includes(name) && Number.isInteger(y) && y>=2021 && y<=2026);
const utc = (year,month=0,d=1)=>Date.UTC(year,month,d)/1000;
const start=utc(y-1,11), from=utc(y), end=y===2026?utc(y,11,19):utc(y+1);
const bars=await download(y,start,end,market);
const hash=validate(bars,start,end).sha256;
const signals={};
function record(key,rows) {
  const pairs=rows.filter(x=>x.t>=from && x.t<end).map(x=>[x.t,x.side]);
  assert.ok(pairs.every(([t,s])=>Number.isSafeInteger(t)&&[1,-1].includes(s)));
  signals[key]=pairs.sort((a,b)=>a[0]-b[0]);
  console.log(key,pairs.length);
}
for (const key of ['nq2','fvg','fade','big',...(gold?['lyriac']:['nq1','zero'])]) {
  record(key,desks[key+'Trades']({'5m':bars},{from,market}));
}
if(gold) {
  const sop=createRequire(import.meta.url)('../../../assets/mosha-sop.js');
  const F=loadFns(), B={'1m':[],'5m':bars}, rows=[];
  for(const tf of ['15m','30m','1h','4h','1d']) B[tf]=group(bars,sop.SEC[tf]);
  for(let m=0;m<12;m++){
    const a=utc(y,m), b=Math.min(end,utc(y,m+1));
    const slice=Object.fromEntries(Object.entries(B).map(([k,v])=>[k,v.filter(x=>x.time>=a-sop.BACK[k]*86400 && x.time+sop.SEC[k]<=b)]));
    for(const r of sop.deskTrades(slice,F,{from:a,market})) if(r.t>=a && r.t<b)rows.push(r);
  }
  record('mosha5',rows);
}
fs.writeFileSync('signals-'+name+'-'+y+'.json',JSON.stringify({name,y,hash,signals}));
