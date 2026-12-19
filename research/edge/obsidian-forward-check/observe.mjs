// Run from the repository root with the pinned research checkout in .model.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {obsidianTrades,OBS_RR} from '../../../.model/council/edge-desks-2.mjs';
import {features,parseVix} from '../../../.model/research/edge/obsidian-paper-v2/indicators.mjs';
import {regimes,nasFlags} from '../../../.model/research/edge/obsidian-paper-v2/filters.mjs';
import {validate} from '../../../.model/research/edge/obsidian-paper-v2/gold.mjs';
import {eligible} from '../../../.model/research/edge/obsidian-paper-v2/nasdaq.mjs';
import {replay} from '../../../.model/research/edge/obsidian-paper-v2/run.mjs';
import {combine,pause} from '../../../.model/research/edge/obsidian-paper-v2/cross.mjs';

const utc=(y,m=0,d=1)=>Date.UTC(y,m,d)/1000;
const day=86400,cut=utc(2026,11,19),start=cut+day;
const iso=t=>new Date(t*1000).toISOString();
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const round=v=>+v.toFixed(5);
const syms=['xau','nas100'];

async function candles(sym,from,to) {
  const bars=[];
  for(let a=from;a<to;a+=4900*300){
    const b=Math.min(to,a+4900*300);
    let slice;
    for(let i=0;i<3;i++){
      try {
        const res=await fetch('https://aureumdesk.co.uk/md/bars?sym='+sym+'&tf=5m&from='+a+'&to='+b,{signal:AbortSignal.timeout(35000)});
        assert.ok(res.ok,'Feed HTTP '+res.status);
        const j=await res.json();
        assert.equal(j.src,'OANDA');
        assert.equal(j.inst,sym==='xau'?'XAU_USD':'NAS100_USD');
        assert.equal(j.tf,'5m');
        slice=j.bars.filter(x=>!x.live&&x.time>=a&&x.time+300<=b);
        assert.ok(slice.length||b-a<5*day,'Empty feed');
        break;
      }catch(e){if(i===2)throw e;await new Promise(r=>setTimeout(r,1500*(i+1)));}
    }
    bars.push(...slice);
  }
  validate(bars,from,to);
  return bars;
}

// The original prepare() applies a live-observation filter after Dec 2026.
// Historical replays need only the same side, stop and cost checks.
function goldRows(trades,rr){
  return trades.map(t=>{
    const distance=t.side*(t.entry-t.stop),rule=t.kind.replace('obsidian-','');
    assert.ok(distance>0&&['g1','g2','g3'].includes(rule));
    assert.ok(Math.abs((t.target-t.entry)*t.side/distance-(rule==='g2'?2:rr))<1e-5);
    const cost=.20/distance,open=t.status==='open';
    return {id:t.id,t:t.t,key:'xau:'+t.side,rule,cost,end:open?Infinity:t.endT+300,net:open?null:t.R-cost};
  }).sort((a,b)=>a.t-b.t||(a.id<b.id?-1:1));
}

function book(sym,bars,from,to,vix,v2){
  const gold=sym==='xau',rr=v2?6:2,old={...OBS_RR};
  let trades;
  try{
    if(gold)OBS_RR.g1=OBS_RR.g3=rr;
    trades=obsidianTrades({'5m':bars},{from,market:sym}).filter(t=>t.t>=from&&t.t<to);
  }finally{Object.assign(OBS_RR,old);}
  const byId=new Map(trades.map(t=>[t.id,t]));
  assert.equal(trades.length,byId.size);
  const rows=gold?goldRows(trades,rr):eligible(trades,from,to,null);
  const series=v2?features(bars):null;
  const accepted=rows.filter(x=>{
    const t=byId.get(x.id),clock=t.log[0].t;
    assert.ok(Number.isSafeInteger(clock)&&clock<=t.t&&t.t<to);
    assert.ok(x.net===null||Number.isFinite(x.net)&&x.end<=to&&x.end>x.t);
    if(!v2)return true;
    const f=series.get(clock);
    if(gold){assert.ok(Number.isFinite(f?.z),'Missing z-score '+iso(clock));return t.side*f.z<2;}
    const gate=nasFlags(vix(clock),Number.isFinite(f?.ema)?t.side*f.ema>0:null);
    assert.notEqual(gate.qEMA,null,'Missing prior VIX or EMA '+iso(clock));
    return gate.qEMA;
  });
  return replay(accepted,v2&&!gold?'skip09':'control').map(x=>({...x,market:gold?'gold':'nasdaq',trade:byId.get(x.id)}));
}

function pair(data,from,to,vix,v2=true){
  return syms.flatMap(sym=>book(sym,data[sym].filter(b=>b.time>=utc(new Date(from*1000).getUTCFullYear()-1,11)&&b.time+300<=to),from,to,vix,v2));
}
export function slots(rows){
  const sorted=[...rows].sort((a,b)=>a.t-b.t||a.market.localeCompare(b.market)||a.id.localeCompare(b.id));
  const result=[];
  let free=-Infinity;
  for(const x of sorted)if(x.t>=free){result.push(x);free=x.end;}
  return result;
}
const fields=['market','t','side','entry','stop','target','status','R','exit','endT'];
export function verify(rows,reference){
  const selected=slots(rows).filter(x=>x.net!==null);
  assert.equal(selected.length,reference.length);
  const index=new Map(reference.map(t=>[t.id,t]));
  for(const x of selected){
    const t=index.get('v2-'+x.id);
    assert.ok(t,'Missing trade '+x.id);
    for(const k of fields)assert.equal(x.trade[k],t[k],x.id+' '+k);
    index.delete(t.id);
  }
  assert.equal(index.size,0);
  return selected.length;
}
export function report(groups){
  const closed=groups.flatMap(slots).filter(x=>x.net!==null);
  const m=combine(groups,1);
  assert.equal(m.n,closed.length);
  const months={};
  for(const x of closed){
    const k=iso(x.end).slice(0,7);
    (months[k]??=[]).push(x);
  }
  const monthly=Object.fromEntries(Object.entries(months).map(([k,rs])=>[k,combine([rs]).ordinary]));
  const top=closed.map(t=>t.net).filter(n=>n>0).sort((a,b)=>b-a).slice(0,2);
  return {...m,withoutBestTwo:round(closed.reduce((n,t)=>n+t.net,0)-top.reduce((a,b)=>a+b,0)),monthly};
}

export function reconcile(previous,output) {
  assert.equal(previous.start,output.start);
  assert.ok(previous.asOf<=output.asOf,'Observation clock moved backwards');
  for(const sym of syms)assert.ok(previous.lastCandle[sym]<=output.lastCandle[sym],'Missing recent '+sym+' bars');
  const firstSeen=new Map();
  assert.ok(previous.books,'Missing prior trade book');
  assert.deepEqual(Object.keys(previous.books).sort(),Object.keys(output.books).sort());
  for(const [name,old] of Object.entries(previous.books)){
    const entries=output.books[name];
    const byId=new Map(entries.map(r=>[r.id,r]));
    const past=new Set(old.map(r=>r.id));
    const cutoff=Math.min(...syms.map(s=>Date.parse(previous.lastCandle[s])/1000))+300;
    for(const r of old){
      const current=byId.get(r.id);
      assert.ok(current,'Previous trade disappeared from '+name);
      for(const field of (r.R==null?fields.slice(0,6):fields))assert.equal(current[field],r[field],'Revision in '+name+' '+field);
      current.firstSeen=r.firstSeen;
      if(name==='control')firstSeen.set(r.id,r.firstSeen);
    }
    for(const r of entries)assert.ok(past.has(r.id)||r.t>=cutoff,'Backfilled entry in '+name);
  }
  for(const r of output.records)r.firstSeen=firstSeen.get(r.id)||output.asOf;
}

function summary(output) {
  const lines=['# Obsidian V2 · paper observations','',output.start.slice(0,10)+' through '+output.asOf.slice(0,16)+' UTC. Simulated from closed candles. Annual resets.','',
    '| Book | Closed | Open | Net R | Double costs R | Realized drawdown R | Without two best wins R |',
    '|---|---:|---:|---:|---:|---:|---:|'];
  for(const [k,v] of Object.entries(output.results))lines.push('| '+[k,v.n,v.open,...[v.ordinary.net,v.double.net,v.ordinary.dd,v.withoutBestTwo].map(n=>n.toFixed(2))].join(' | ')+' |');
  lines.push('','The 2026 baseline matched all 660 closed trades. The two pause rules use prior-day shadow trades and are research only. No account actions.');
  if(output.results.control.n<150||output.asOf<'2027-04-01')lines.push('','Waiting for 150 closed V2 trades and three full calendar months before the first review.');
  return lines.join('\n')+'\n';
}

async function main(){
  const now=Math.floor(Date.now()/300000)*300;
  assert.ok(now>=cut);
  const vix=regimes(parseVix(fs.readFileSync('vix.csv','utf8')));
  const data=Object.fromEntries(await Promise.all(syms.map(async sym=>[sym,await candles(sym,utc(2025,11),now)])));
  const last=syms.map(k=>data[k].at(-1).time);
  assert.ok(Math.max(...last)-Math.min(...last)<=3600,'Market feeds out of sync');
  const ref=read('history/obsidian/v2.json').records.filter(t=>t.t>=utc(2026)&&t.t<cut);
  assert.equal(ref.length,660);
  const sample=pair(data,utc(2026),cut,vix);
  verify(sample,ref);
  const expected=read('.model/research/edge/obsidian-paper-v2/cross-results.json').portfolio.candidateSingle.annual[5];
  assert.deepEqual(combine([sample],1),expected);
  console.log('Verified 660 trades and matched 2026 baseline',expected.ordinary);
  for(const end of [utc(2026,3),utc(2026,6),utc(2026,9),utc(2026,11),utc(2026,11,11)]){
    const n=verify(pair(data,utc(2026),end,vix),ref.filter(t=>t.endT+300<=end));
    console.log('Verified prefix',iso(end),n);
  }
  const original=[],control=[];
  for(let y=2026;utc(y)<now;y++){
    const from=Math.max(start,utc(y)),to=Math.min(now,utc(y+1));
    if(to<=from)continue;
    original.push(pair(data,from,to,vix,false));
    control.push(pair(data,from,to,vix));
  }
  const books={original,control};
  for(const size of [30,60])books['pause'+size]=pause([sample,...control],size).slice(1);
  const results=Object.fromEntries(Object.entries(books).map(([k,groups])=>[k,report(groups)]));
  const records=control.flatMap(slots).map(x=>({...x.trade,id:'forward-'+x.id,r0:Math.abs(x.trade.entry-x.trade.stop),src:'replay'}));
  const output={asOf:iso(now),start:iso(start),lastCandle:Object.fromEntries(syms.map(k=>[k,iso(data[k].at(-1).time)])),results};
  console.log('Paper observation',JSON.stringify(output));
  output.records=records;
  output.books=Object.fromEntries(Object.entries(books).map(([name,groups])=>[name,groups.flatMap(slots).map(x=>{
    const row={id:'forward-'+x.id,firstSeen:output.asOf};
    for(const field of fields)row[field]=x.trade[field];
    return row;
  })]));
  if(fs.existsSync('previous/observations.json')){
    reconcile(read('previous/observations.json'),output);
    console.log('Reconciled prior observations');
  }else for(const r of records)r.firstSeen=output.asOf;
  if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary(output));
  fs.writeFileSync('observations.json',JSON.stringify(output));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main();
