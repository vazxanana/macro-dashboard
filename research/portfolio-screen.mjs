// Paper research only. Run from repo root with Node 22. No network or broker.
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const rows=JSON.parse(gunzipSync(readFileSync('cloudflare/src/obsidian-y/book.bin'))).sort((a,b)=>a.t-b.t||a.i-b.i);
const start=Date.UTC(2026,0)/1000,split=Date.UTC(2026,8)/1000,end=Date.UTC(2026,11,24)/1000;
const month=t=>new Date(t*1000).getUTCMonth();
for(const r of rows){
  assert(r.t>=start&&r.end<end&&r.t<=r.end&&r.rule>=0&&r.rule<6&&Number.isFinite(r.gross)&&r.fee>=0);
  const b=Buffer.from(r.path,'base64');
  assert.equal(b.length,6*(1+(r.end-r.t)/60));
  r.v=new Int16Array(b.buffer,b.byteOffset,b.length/2);
}
// One order per rule in the source ledger. Never free a slot on the same minute as an exit.
function select(p,from,to,includeOpen=false){
  let active=[],chosen=[];
  for(const r of rows){
    if(r.t<from||r.t>=to||!(p.mask&(1<<r.rule))||p.side&&r.side!==p.side)continue;
    const hour=Math.floor(r.t/3600)%24;
    if(p.session===1&&hour>=12||p.session===2&&hour<12)continue;
    active=active.filter(x=>x.end>=r.t);
    if(active.length>=p.cap)continue;
    active.push(r);chosen.push(r);
  }
  return includeOpen?chosen:chosen.filter(r=>r.end<to&&r.reason!=='Open');
}
function stats(trades,from,to,cost,trim,detail=false){
  const ret=r=>.5*(r.gross-cost*r.fee);
  const winners=trades.filter(r=>ret(r)>0).sort((a,b)=>ret(b)-ret(a)).slice(0,trim);
  const kept=trades.filter(r=>!winners.includes(r)).sort((a,b)=>a.end-b.end);
  let net=0,peak=100,dd=0;
  const months=Array(12).fill(0);
  for(const r of kept){
    net+=ret(r);months[month(r.end)]+=ret(r);
    peak=Math.max(peak,100+net);dd=Math.max(dd,100*(peak-100-net)/peak);
  }
  const result={n:kept.length,net,closedDD:dd,monthly:months.slice(month(from),month(to-1)+1)};
  if(!detail)return result;
  // Combine all concurrent marked paths. Include running P&L up to the split or archive cutoff.
  const n=(to-from)/60,h=new Float64Array(n),l=new Float64Array(n),pay=new Float64Array(n);
  for(const r of detail.filter(t=>!winners.includes(t))){
    const a=(r.t-from)/60,b=(r.end-from)/60;
    for(let i=a,k=0;i<=b&&i<n;i++,k+=3){
      h[i]+=.5*(r.v[k]/1000-cost*r.fee);
      l[i]+=.5*(r.v[k+1]/1000-cost*r.fee);
    }
    if(b+1<n&&r.reason!=='Open')pay[b+1]+=ret(r);
  }
  let bal=100;peak=100;dd=0;
  for(let i=0;i<n;i++){
    bal+=pay[i];peak=Math.max(peak,bal+h[i]);dd=Math.max(dd,100*(peak-bal-l[i])/peak);
  }
  result.pathDD=dd;return result;
}
const grid=[];
for(let mask=1;mask<64;mask++)for(const cap of [1,2,3,6])for(const side of [-1,0,1])for(const session of [0,1,2]){
  const p={mask,cap,side,session},tr=select(p,start,split);
  if(tr.length<60)continue;
  const fit=stats(tr,start,split,2,3);
  const score=Math.min(...fit.monthly)+fit.net/8-fit.closedDD;
  grid.push({p,score,fit});
}
grid.sort((a,b)=>b.score-a.score);
assert(grid.length);
const selected=[grid[0].p,{mask:63,cap:6,side:0,session:0},{mask:63,cap:1,side:0,session:0},{mask:8,cap:1,side:0,session:0}];
const results=selected.map(p=>{
  const tr=select(p,split,end),all=select(p,split,end,true);
  return {p,base:stats(tr,split,end,1,0,all),stress:stats(tr,split,end,2,3,all)};
});
const report=JSON.stringify({tested:63*4*3*3,eligible:grid.length,training:grid[0],results},(k,v)=>typeof v==='number'?Number(v.toFixed(6)):v,2);
if(process.argv[2])writeFileSync(process.argv[2],report);
console.log('Paper replay complete',createHash('sha256').update(report).digest('hex'));
