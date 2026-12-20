// Frozen 2026 diagnostics only. No account data or order path.
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {prepare, replay, START} from './run.mjs';

const utc=(month,day=1)=>Date.UTC(2026,month-1,day)/1000;
const rules=['g1','g2','g3','f1','l8','l9'];
const round=x=>+x.toFixed(5);
const sum=a=>a.reduce((s,n)=>s+n,0);
const periods=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec01-02','Dec03-19'];
const bucket=x=>x.t>=utc(12,3)?12:new Date(x.t*1000).getUTCMonth();

export function experiment(rows,mode) {
  if(!['pause','oneMarket'].includes(mode)) throw Error('Unknown experiment');
  const occupied=new Map(),paused=new Map(),pending=[],book=[];
  for(const x of rows) {
    // Deliberately defer outcomes with the same timestamp as this entry.
    while(pending.length && pending[0].end<x.t) {
      const completed=pending.shift();
      if(completed.net<0) paused.set(completed.rule,Math.floor(completed.end/86400));
    }
    const key=mode==='oneMarket'?x.key.split(':')[0]:x.key;
    if(occupied.get(key)>x.t || (mode==='pause' && paused.get(x.rule)===x.day)) continue;
    occupied.set(key,x.end);
    book.push(x);
    if(x.net!==null) {
      pending.push(x);
      pending.sort((a,b)=>a.end-b.end);
    }
  }
  return book;
}

function stats(book,legacy) {
  const closed=book.filter(x=>x.net!==null).sort((a,b)=>a.end-b.end||a.t-b.t||(a.id<b.id?-1:1));
  let net=0,peak=0,dd=0;
  for(const x of closed) {
    net+=x.net;
    peak=Math.max(peak,net);
    dd=Math.max(dd,peak-net);
  }
  const wins=closed.filter(x=>x.net>0).map(x=>x.net).sort((a,b)=>b-a);
  const gold=sum(closed.filter(x=>x.key.startsWith('xau:')).map(x=>x.net));
  return {n:closed.length,open:book.length-closed.length,wins:wins.length,
    net:round(net),gold:round(gold),nasdaq:round(net-gold),
    double:round(net-sum(closed.map(x=>x.cost))),dd:round(dd),
    minusTwo:round(net-sum(wins.slice(0,2))),legacy:closed.filter(x=>legacy.has(x.id)).length};
}

export function monthly(records) {
  const legacy=new Set(records.filter(r=>['obsidian-g1','obsidian-g3'].includes(r.kind)
    && (r.target==null||Math.abs((r.target-r.entry)/(r.entry-r.stop)-2)>0.01)).map(r=>r.id));
  const slices=[prepare(records,utc(1),utc(12,3)),prepare(records,utc(12,3),utc(12,20))];
  const books={};
  for(const mode of ['control','skip09','costCap','pause','oneMarket',...rules]) {
    books[mode]=slices.flatMap(rows=>{
      if(rules.includes(mode)) return replay(rows.filter(x=>x.rule!==mode),'control');
      if(['pause','oneMarket'].includes(mode)) return experiment(rows,mode);
      return replay(rows,mode);
    });
  }
  const interval=(from,to)=>{
    const rows=Object.fromEntries(Object.entries(books).map(([k,b])=>
      [k,stats(b.filter(x=>bucket(x)>=from && bucket(x)<to),legacy)]));
    for(const s of Object.values(rows)) s.delta=round(s.net-rows.control.net);
    return rows;
  };
  const months=Object.fromEntries(periods.map((k,i)=>[k,interval(i,i+1)]));
  const first=interval(0,6),later=interval(6,11),all=interval(0,11);
  // Re-run the whole sequence when a rule is removed. A new fill can in
  // turn displace a later trade, even on a different day.
  const history=books.control.filter(x=>x.t<utc(12));
  const reversed=[...slices[0]].sort((a,b)=>a.t-b.t||(a.id>b.id?-1:1));
  const reverseBase=stats(replay(reversed,'control').filter(x=>x.t<utc(12)),legacy);
  const attribution={};
  for(const k of rules) {
    const other=books[k].filter(x=>x.t<utc(12));
    const present=new Set(history.map(x=>x.id)),remaining=new Set(other.map(x=>x.id));
    const winners=other.filter(x=>!present.has(x.id));
    const displaced=history.filter(x=>x.rule!==k&&!remaining.has(x.id));
    const reversedOther=replay(reversed.filter(x=>x.rule!==k),'control').filter(x=>x.t<utc(12));
    attribution[k]={
      own:stats(history.filter(x=>x.rule===k),legacy),
      newFills:stats(winners,legacy),lostOtherFills:stats(displaced,legacy),
      omissionDelta:all[k].delta,
      reverseTieDelta:round(stats(reversedOther,legacy).net-reverseBase.net),
      monthsHelpedByRule:periods.slice(0,11).filter(m=>months[m][k].delta<0).length
    };
  }
  const screen={};
  for(const mode of ['pause','oneMarket']) {
    const better=periods.slice(6,11).filter(k=>months[k][mode].delta>0).length;
    const pass=[first,later].every(b=>b[mode].delta>0 && b[mode].double>b.control.double && b[mode].dd<=b.control.dd);
    screen[mode]={better,shortlisted:pass&&better>=3};
  }
  return {months,first,later,all,screen,attribution};
}

// Separate diagnostic only. Never feeds into the pre-registered comparison.
export function goldShadow(desk) {
  const end=Math.floor(Date.parse(desk.at)/1000)+1;
  if(!Number.isFinite(end)) throw Error('Invalid desk date');
  const records=desk.records.filter(r=>['obsidian-g1','obsidian-g2','obsidian-g3'].includes(r.kind));
  const rows=prepare(records,START,end);
  const control=replay(rows,'control');
  const cutoff=control[149]?.t;
  const cohort=rows.filter(x=>cutoff===undefined||x.t<=cutoff);
  const ids=new Set(cohort.map(x=>x.id));
  const wrongTarget=records.some(r=>ids.has(r.id) &&
    (r.target==null||Math.abs((r.target-r.entry)/(r.entry-r.stop)-2)>0.01));
  if(wrongTarget) return {status:'invalid: gold target changed'};
  const withG2=stats(replay(cohort,'control'),new Set());
  const withoutG2=stats(replay(cohort.filter(x=>x.rule!=='g2'),'control'),new Set());
  return {status:cutoff!==undefined && !withG2.open && !withoutG2.open?'review only':'pending',
    cutoff:cutoff??null,withG2,withoutG2,delta:round(withoutG2.net-withG2.net)};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const desk=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  const result=process.argv[3]==='shadow'?goldShadow(desk):monthly(desk.records);
  console.log(JSON.stringify(result,null,2));
}
