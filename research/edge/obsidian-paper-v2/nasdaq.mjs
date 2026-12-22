// Standalone paper replay. No account or execution imports. Run in an isolated Node process.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {obsidianTrades,OBS_RULES,OBS_LEADS,OBS_QM} from '../../../council/edge-desks-2.mjs';
import {validate,stats} from './gold.mjs';
import {replay} from './run.mjs';

const utc=(y,m=0,d=1)=>Date.UTC(y,m,d)/1000;
const years=[2021,2022,2023,2024,2025,2026];
const targets={f1:3,l8:6,l9:2,m1:4};
const keys=['current','R2','R3','R4','R6','skip09','noF1','noL8','noL9','noM1'];

async function download(year,start,end) {
  const file='.paper-bars/nas100-'+year+'.json';
  if(fs.existsSync(file))return JSON.parse(fs.readFileSync(file,'utf8'));
  const all=[];
  for(let a=start;a<end;a+=4900*300) {
    const b=Math.min(end,a+4900*300);
    for(let i=0;i<4;i++) {
      try {
        const res=await fetch('https://aureumdesk.co.uk/md/bars?sym=nas100&tf=5m&from='+a+'&to='+b,
          {signal:AbortSignal.timeout(40000)});
        if(!res.ok) throw Error('Feed HTTP '+res.status);
        const j=await res.json();
        if(j.src!=='OANDA'||j.inst!=='NAS100_USD'||j.tf!=='5m'||!Array.isArray(j.bars))throw Error('Feed mismatch '+j.inst);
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

export function eligible(trades,from,to,rr) {
  const ids=new Set(),rows=[];
  for(const x of trades) {
    const rule=x.kind.replace(/^obsidian-/,'');
    if(!Object.hasOwn(targets,rule)||x.t<from||x.t>=to)continue;
    const dist=x.side*(x.entry-x.stop),open=x.status==='open';
    if(x.market!=='nas100'||!x.id||ids.has(x.id)||!Number.isSafeInteger(x.t)||
       ![1,-1].includes(x.side)||!(dist>0)||![x.entry,x.stop,x.target].every(v=>Number.isFinite(v)&&v>0)||
       Math.abs(x.side*(x.target-x.entry)/dist-(rr??targets[rule]))>1e-5||
       (!open&&(!Number.isFinite(x.R)||!Number.isSafeInteger(x.endT)||x.endT<x.t)))
      throw Error('Invalid Nasdaq fill '+x.id);
    ids.add(x.id);
    const hour=new Date(x.t*1000).getUTCHours();
    if(hour>=20||(rule==='f1'&&hour===6))continue;
    const cost=0.000054*x.entry/dist;
    rows.push({id:x.id,t:x.t,rule,hour,key:'nas100:'+x.side,
      end:open?Infinity:x.endT+300,net:open?null:x.R-cost,cost});
  }
  return rows.sort((a,b)=>a.t-b.t||(a.id<b.id?-1:1));
}

export function simulate(bars,from,to,rr,engine=obsidianTrades) {
  const rules=[...OBS_RULES,...OBS_LEADS,...OBS_QM].filter(x=>Object.hasOwn(targets,x.id.toLowerCase()));
  if(rules.length!==4||rules.some(x=>x.g.rr!==targets[x.id.toLowerCase()]))throw Error('Unexpected base rules');
  const saved=rules.map(x=>x.g);
  try {
    if(rr!=null)for(const x of rules)x.g={...x.g,rr};
    return eligible(engine({'5m':bars},{from,market:'nas100'}),from,to,rr);
  } finally {rules.forEach((x,i)=>{x.g=saved[i]});}
}

function yearBooks(bars,y,end) {
  const books={};
  for(const rr of [null,2,3,4,6]) {
    const rows=simulate(bars,utc(y),end,rr);
    if(!Object.keys(targets).every(r=>rows.some(x=>x.rule===r))) throw Error('Missing rule');
    books[rr?'R'+rr:'current']=replay(rows,'control');
    if(!rr){
      books.skip09=replay(rows,'skip09');
      for(const rule of Object.keys(targets))
        books['no'+rule.toUpperCase()]=replay(rows.filter(x=>x.rule!==rule),'control');
    }
  }
  return books;
}

export function screen(periods) {
  if(periods.length!==3)throw Error('Need three periods');
  return keys.slice(1).filter(k=>periods.every(p=>p[k].net>p.current.net&&
    p[k].double>Math.max(0,p.current.double)&&p[k].dd<=p.current.dd));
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
    const annual=data.map(x=>table(x.books));
    const october=select(utc(2026,9),utc(2026,10)).current;
    const details=Object.fromEntries(Object.keys(targets).map(k=>[k,stats(october.filter(x=>x.rule===k))]));
    const out={annual,periods,months,october:details,shortlist:screen(periods),coverage:data.map(x=>x.coverage)};
    fs.writeFileSync('nasdaq-results.json',JSON.stringify(out,null,2));
    for(const [k,v] of Object.entries(out))console.log('RESULT '+k+' '+JSON.stringify(v));
    if(process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,
      '### Nasdaq 100 paper replay in R\n\n| Period | Variant | Closed | Net | Double cost | Drawdown | Without top two |\n|---|---|---:|---:|---:|---:|---:|\n'+
      periods.flatMap((p,i)=>keys.map(k=>[2021+i*2+'–'+(2022+i*2),k,p[k].n,p[k].net,p[k].double,p[k].dd,p[k].minusTwo].join(' | '))).join('\n')+
      '\n\nShortlist — '+(out.shortlist.join(', ')||'none')+'\n');
  }
}
