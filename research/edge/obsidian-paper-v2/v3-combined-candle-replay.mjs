// Research only: no cTrader imports, broker request, or order output.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {obsidianTrades, OBS_RR} from '../../../council/edge-desks-2.mjs';

const [root, market] = process.argv.slice(2);
assert.ok(root && ['xau','nas100'].includes(market), 'Pass input directory and xau or nas100');
const spec = market === 'xau' ? 'gold' : 'nasdaq';
const revision = '043c34464cc581913cf82101089dac45bad2dbcaf4fc47a2e451fb94b55dcb59';
const from = Date.UTC(2026,11,1)/1000, before = Date.UTC(2026,11,19)/1000;
const bytes = fs.readFileSync(path.join(root,'v3-combined.json'));
assert.equal(createHash('sha256').update(bytes).digest('hex'),revision);
const raw = JSON.parse(fs.readFileSync(path.join(root,'raw',market+'.json')));
assert.ok(raw.length>=9000 && raw.at(-1).time+300>=before-4*3600);
assert.ok(raw.every(b=>[b.time,b.open,b.high,b.low,b.close,b.volume].every(Number.isFinite) &&
  b.high>=Math.max(b.close,b.open) && Math.min(b.close,b.open)>=b.low && b.low>0));
const frozen = JSON.parse(fs.readFileSync(path.join(root,'ema-'+spec+'.json'))).closes;
assert.deepEqual(raw.map(b=>[b.time,b.close,b.high,b.low,b.volume]),
  frozen.filter(b=>b[0]>=Date.UTC(2026,10,1)/1000&&b[0]<before));
const published = JSON.parse(bytes);
const key = x => [x.kind,x.side,x.t].join(':');
const release = published.records.filter(x=>x.market===market && x.t>=from && x.t<before);
const expected = new Map(release.map(r=>[key(r),r]));
assert.equal(expected.size,release.length);
const byStart = new Map();
for(const x of release)byStart.set(x.t,[...(byStart.get(x.t)||[]),x]);
const outcomes = new Map(release.map(x=>[key(x),{
  kind:x.kind, time:x.t, intent:/\blimit\b/i.test(x.log[0].text)?'limit':'market',
  open:false, close:false, eventually:false, exitAtClose:false, earlyExit:false,
}]));
const eq = (a,b,fields) => fields.every(k=>typeof a[k]==='number'&&typeof b[k]==='number'
  ? Math.abs(a[k]-b[k])<1e-7 : a[k]===b[k]);
function run(past,forming){
  return new Map(obsidianTrades({'5m':past,live5:forming},{from,market}).map(x=>[key(x),x]));
}
if(market==='xau')OBS_RR.g1=OBS_RR.g3=6;
const fields = ['side','t','entry','stop','target'];
const exit = ['status','endT','exit','R'];
const batch = run(raw);
for(const [id,b] of expected)assert.ok(batch.has(id)&&eq(batch.get(id),b,[...fields,...exit]),'Full replay mismatch: '+id);
let bars=0, upstreamOpen=0, upstreamClose=0;
for(let i=raw.findIndex(b=>b.time>=from);i<raw.length;i++){
  const b=raw[i], p=b.open, prior=raw.slice(0,i);
  const open=run(prior,{time:b.time,open:p,high:p,low:p,close:p});
  const close=run(raw.slice(0,i+1));
  bars++;
  upstreamOpen += [...open.values()].filter(x=>x.t===b.time&&x.status==='open').length;
  upstreamClose += [...close.values()].filter(x=>x.t===b.time).length;
  for(const x of byStart.get(b.time)||[]){
    const id=key(x), row=outcomes.get(id), a=open.get(id), c=close.get(id);
    row.open=!!a&&a.status==='open'&&eq(a,x,fields);
    row.close=!!c&&eq(c,x,fields);
  }
  for(const [id,x] of expected){
    if(x.t>b.time||x.endT<b.time)continue;
    const row=outcomes.get(id), a=open.get(id), c=close.get(id);
    row.eventually ||= (!!c&&eq(c,x,fields));
    if((a&&eq(a,x,exit))||(b.time<x.endT&&c&&eq(c,x,exit)))row.earlyExit=true;
    if(b.time===x.endT&&c&&eq(c,x,exit))row.exitAtClose=true;
  }
}
const rows=[...outcomes.values()], counts={};
for(const k of ['market','limit']){
  const a=rows.filter(x=>x.intent===k);
  counts[k]={total:a.length,asOfOpen:a.filter(x=>x.open).length,asOfClose:a.filter(x=>x.close).length,
    eventually:a.filter(x=>x.eventually).length,exitAtClose:a.filter(x=>x.exitAtClose).length,
    earlyExit:a.filter(x=>x.earlyExit).length};
}
console.log(JSON.stringify({revision,market,verifiedCandles:raw.length,bars,upstreamOpen,upstreamClose,releaseTrades:rows.length,counts,
  exceptions:rows.filter(x=>!x.open||!x.exitAtClose||x.earlyExit)}));
