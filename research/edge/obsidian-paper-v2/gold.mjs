// Standalone paper replay. No account or execution imports. Run in an isolated Node process.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {obsidianTrades,OBS_RR} from '../../../council/edge-desks-2.mjs';
import {prepare,replay} from './run.mjs';

const utc=(y,m=0,d=1)=>Date.UTC(y,m,d)/1000;
const years=[2021,2022,2023,2024,2025,2026];
const keys=['R2','R3','R4','R6','noG2'];
const round=n=>+n.toFixed(5);
const sum=a=>a.reduce((s,x)=>s+x,0);

export function validate(bars,start,end) {
  let prev=start-300,maxGap=0;
  const counts=new Map();
  for(const {time:t,open:o,high:h,low:l,close:c,live} of bars) {
    if(live||!Number.isInteger(t)||t%300||t<start||t>=end||t<=prev||
       ![o,h,l,c].every(x=>Number.isFinite(x)&&x>0)||l>Math.min(o,c)||h<Math.max(o,c))
      throw Error('Invalid gold candle at '+t);
    maxGap=Math.max(maxGap,t-prev);
    prev=t;
    const month=new Date(t*1000).toISOString().slice(0,7);
    counts.set(month,(counts.get(month)||0)+1);
  }
  maxGap=Math.max(maxGap,end-prev);
  if(!bars.length||maxGap>5*86400) throw Error('Missing candle coverage: '+maxGap);
  return {count:bars.length,maxGapHours:round(maxGap/3600),counts:Object.fromEntries(counts),
    sha256:createHash('sha256').update(JSON.stringify(bars)).digest('hex')};
}

async function download(year,start,end) {
  const file='.paper-bars/xau-'+year+'.json';
  if(fs.existsSync(file))return JSON.parse(fs.readFileSync(file,'utf8'));
  const all=[];
  for(let a=start;a<end;a+=4900*300) {
    const b=Math.min(end,a+4900*300);
    for(let i=0;i<4;i++) {
      try {
        const res=await fetch('https://aureumdesk.co.uk/md/bars?sym=xau&tf=5m&from='+a+'&to='+b,
          {signal:AbortSignal.timeout(40000)});
        if(!res.ok) throw Error('Feed HTTP '+res.status);
        const j=await res.json();
        if(j.src!=='OANDA'||j.inst!=='XAU_USD'||j.tf!=='5m'||!Array.isArray(j.bars))throw Error('Feed mismatch');
        const part=j.bars.filter(x=>!x.live&&x.time>=a&&x.time<b);
        if(!part.length&&b-a>5*86400) throw Error('Empty feed window');
        all.push(...part);
        break;
      } catch(e) {
        if(i===3)throw e;
        await sleep(2000*(i+1));
      }
    }
    await sleep(250);
  }
  validate(all,start,end);
  fs.mkdirSync('.paper-bars',{recursive:true});
  fs.writeFileSync(file,JSON.stringify(all));
  return all;
}

export function simulate(bars,from,to,rr,engine=obsidianTrades) {
  const saved=[OBS_RR.g1,OBS_RR.g3];
  try {
    OBS_RR.g1=OBS_RR.g3=rr;
    const trades=engine({'5m':bars},{from,market:'xau'});
    for(const r of trades) {
      const expected=r.kind==='obsidian-g2'?2:rr;
      if(r.target==null||Math.abs((r.target-r.entry)/(r.entry-r.stop)-expected)>1e-5)
        throw Error('Target mismatch');
    }
    const rows=prepare(trades,from,to);
    // endT is the *open* of the exit candle. Its intrabar outcome is unknown at that open.
    for(const x of rows) x.end+=300;
    return rows;
  } finally { [OBS_RR.g1,OBS_RR.g3]=saved; }
}

export function stats(book) {
  const rows=book.filter(x=>x.net!==null).sort((a,b)=>a.end-b.end||a.t-b.t||a.id.localeCompare(b.id));
  let net=0,peak=0,dd=0;
  for(const r of rows) {
    net+=r.net;
    peak=Math.max(peak,net);
    dd=Math.max(dd,peak-net);
  }
  const wins=rows.filter(x=>x.net>0).map(x=>x.net).sort((a,b)=>b-a);
  return {n:rows.length,open:book.length-rows.length,wins:wins.length,net:round(net),
    double:round(net-sum(rows.map(x=>x.cost))),dd:round(dd),
    minusTwo:round(net-sum(wins.slice(0,2)))};
}

function yearBooks(bars,y,end) {
  const books={};
  for(const rr of [2,3,4,6]) {
    const rows=simulate(bars,utc(y),end,rr);
    if(!['g1','g2','g3'].every(r=>rows.some(x=>x.rule===r)))throw Error('Missing gold rule');
    books['R'+rr]=replay(rows,'control');
    if(rr===2)books.noG2=replay(rows.filter(x=>x.rule!=='g2'),'control');
  }
  return books;
}

export function screen(periods) {
  if(periods.length!==3)throw Error('Need three periods');
  return keys.slice(1).filter(k=>periods.every(p=>p[k].net>p.R2.net&&
    p[k].double>Math.max(0,p.R2.double)&&p[k].dd<=p.R2.dd));
}

const table=books=>Object.fromEntries(keys.map(k=>[k,stats(books[k])]));
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  if(process.argv[2]==='year') {
    const year=Number(process.argv[3]);
    if(!years.includes(year))throw Error('Invalid year');
    const start=utc(year-1,11),end=year===2026?utc(year,11,19):utc(year+1);
    const bars=await download(year,start,end),coverage=validate(bars,start,end);
    const books=yearBooks(bars,year,end);
    console.log('YEAR',year,coverage.count,JSON.stringify(table(books)));
    fs.writeFileSync('paper-'+year+'.json',JSON.stringify({year,coverage,books}));
  } else if(process.argv[2]==='report') {
    const data=years.map(y=>JSON.parse(fs.readFileSync('paper-'+y+'.json','utf8')));
    const select=(a,b)=>Object.fromEntries(keys.map(k=>[k,data.flatMap(x=>x.books[k]).filter(t=>t.t>=a&&t.t<b)]));
    const periods=[2021,2023,2025].map(y=>table(select(utc(y),utc(y+2))));
    const months=Array.from({length:12},(_,m)=>table(select(utc(2026,m),utc(2026,m+1))));
    const october=select(utc(2026,9),utc(2026,10)).R2;
    const details=Object.fromEntries(['g1','g2','g3'].map(k=>[k,stats(october.filter(x=>x.rule===k))]));
    const out={periods,months,october:details,shortlist:screen(periods),coverage:data.map(x=>x.coverage)};
    console.log('GOLD_RESULT '+JSON.stringify(out));
    if(process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      '### Gold paper replay in R\n\n| Period | Variant | Closed | Net | Double cost | Drawdown | Without top two |\n|---|---|---:|---:|---:|---:|---:|\n'+
      periods.flatMap((p,i)=>keys.map(k=>[2021+i*2+'–'+(2022+i*2),k,p[k].n,p[k].net,p[k].double,p[k].dd,p[k].minusTwo].join(' | '))).join('\n')+
      '\n\nShortlist — '+(out.shortlist.join(', ')||'none')+'\n');
  }
}
