import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {obsidianTrades} from '../../../council/edge-desks-2.mjs';
import {validate,stats,simulate as gold} from './gold.mjs';
import {simulate as nasdaq} from './nasdaq.mjs';
import {replay} from './run.mjs';
import {download,qualifies} from './indicators.mjs';

const day=86400,utc=(y,m=0,d=1)=>Date.UTC(y,m,d)/1000;
const years=[2021,2022,2023,2024,2025,2026];
const keys=['base','confirm','diverge','veto','conflict','daily','weekly','avoidSweep','london','ny','sessions'];
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const round=x=>+x.toFixed(5);
const weights={eurusd:-.576,usdjpy:.136,gbpusd:-.119,usdcad:.091,usdsek:.042,usdchf:.036};
export function dollar(fx) {
  return Object.entries(weights).reduce((v,[k,w])=>v*fx[k]**w,50.14348112);
}
export function lookup(own,series,inverse) {
  const values=[];
  for(const [t,p] of own) {
    const dow=new Date(t*1000).getUTCDay();
    if(!dow||dow===6||!series.has(t))continue;
    const c=series.get(t);
    if(!(p>0&&c>0&&Number.isFinite(c)))continue;
    values.push({t,p,c});
  }
  values.sort((a,b)=>a.t-b.t);
  const moves=new Map();
  for(let i=1;i<values.length;i++) {
    const x=values[i],prev=values[i-1];
    if(x.t-prev.t<=5*day)moves.set(x.t,[Math.sign(x.p-prev.p),Math.sign(x.c-prev.c)*(inverse?-1:1)]);
  }
  return time=>{
    const today=Math.floor(time/day)*day;
    for(let i=1;i<=5;i++)if(moves.has(today-i*day))return moves.get(today-i*day);
    return null;
  };
}
function reference(isGold){
  const prices=k=>new Map(read('history/research/daily/'+k+'.json').rows.map(r=>[r[0],r[4]]));
  if(!isGold)return lookup(prices('nas100'),prices('spx500'),false);
  const fx=Object.keys(weights).map(k=>[k,prices(k)]),own=prices('xau'),index=new Map();
  for(const t of own.keys()){
    const data=Object.fromEntries(fx.map(([k,a])=>[k,a.get(t)]));
    if(Object.values(data).every(v=>v>0))index.set(t,dollar(data));
  }
  return lookup(own,index,true);
}
const clock=zone=>new Intl.DateTimeFormat('en-GB',{timeZone:zone,hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
const uk=clock('Europe/London'),us=clock('America/New_York');
export function windows(t) {
  const l=uk.format(t*1000),n=us.format(t*1000);
  return {london:l>='08:00'&&l<'12:00',ny:n>='09:30'&&n<'12:00'};
}
// Carry only a finished period's extrema into the next period.
export function sweeps(bars) {
  const result=new Map(),state=[{},{}];
  for(const b of bars){
    const d=Math.floor(b.time/day),end=b.time+300;
    const flags=[d,Math.floor((d+3)/7)].map((id,i)=>{
      const s=state[i];
      if(s.id!==id){
        s.prev=s.curr;
        s.curr={lo:Infinity,hi:-Infinity};
        s.id=id;
      }
      if(s.prev){
        if(b.low<s.prev.lo&&b.close>s.prev.lo)s.up=end;
        if(b.high>s.prev.hi&&b.close<s.prev.hi)s.down=end;
      }
      s.curr.lo=Math.min(s.curr.lo,b.low);
      s.curr.hi=Math.max(s.curr.hi,b.high);
      return s.prev?{up:end-s.up<3600,down:end-s.down<3600}:null;
    });
    result.set(end,flags);
  }
  return result;
}
export function gates(time,side,moves,sweep) {
  const {ny,london}=windows(time),own=moves&&moves[0]*side,other=moves&&moves[1]*side;
  const [d,w]=sweep||[],withSide=side>0?'up':'down',against=side>0?'down':'up';
  return {base:true,confirm:moves?other>0:null,diverge:moves?own<0&&other>0:null,
    veto:moves?other>=0:null,conflict:moves?!(other<0&&own>0):null,
    daily:d?d[withSide]:null,weekly:w?w[withSide]:null,
    avoidSweep:d&&w?!d[against]&&!w[against]:null,london,ny,sessions:london||ny};
}
async function run(m,y) {
  const isGold=m==='gold',start=utc(y-1,11),from=utc(y),to=y===2026?utc(y,11,19):utc(y+1);
  const bars=await download(y,start,to,isGold?'xau':'nas100');
  const ref=read(new URL(m+'-results.json',import.meta.url));
  if(validate(bars,start,to).sha256!==ref.coverage[y-2021].sha256)throw Error('Candle mismatch');
  const context=reference(isGold),levels=sweeps(bars),signals=new Map();
  const capture=(b,config)=>{
    const rows=obsidianTrades(b,config);
    for(const x of rows)signals.set(x.id,{t:x.log[0].t,side:x.side});
    return rows;
  };
  const rows=isGold?gold(bars,from,to,2,capture):nasdaq(bars,from,to,null,capture);
  const decisions=new Map(rows.map(x=>{
    const s=signals.get(x.id);
    if(!s||!Number.isFinite(s.t)||s.t>x.t)throw Error('Invalid clock');
    return [x.id,gates(s.t,s.side,context(s.t),levels.get(s.t))];
  }));
  const books={},missing={};
  for(const k of keys){
    missing[k]=rows.filter(x=>decisions.get(x.id)[k]==null).length;
    books[k]=replay(rows.filter(x=>decisions.get(x.id)[k]!==false),'control');
  }
  const expected=isGold?ref.annual[y].R2:ref.annual[y-2021].current;
  if(JSON.stringify(stats(books.base))!==JSON.stringify(expected))throw Error('Control mismatch');
  const extra=read('slice-extra-'+m+'-'+y+'.json');
  const candidate=isGold?extra.books.R6z2:extra.books.qEMA09;
  const frozen=read(new URL('filter-results.json',import.meta.url))[m].annual[y-2021];
  if(JSON.stringify(stats(candidate))!==JSON.stringify(isGold?frozen.R6z2:frozen.qEMA09))throw Error('Prior candidate drift');
  fs.writeFileSync('slice-cross-'+m+'-'+y+'.json',JSON.stringify({books,missing,candidate}));
}
function group(slices){
  return Object.fromEntries(keys.map(k=>[k,stats(slices.flatMap(s=>s.books[k]))]));
}
export function choose(slices){
  if(slices.length!==2)throw Error('Two training years required');
  const p=group(slices);
  return keys.filter(k=>k==='base'||(!slices.some(s=>s.missing[k])&&p[k].n>=p.base.n/4&&
    p[k].net>p.base.net&&p[k].double>Math.max(0,p.base.double)&&p[k].dd<=p.base.dd))
    .sort((a,b)=>p[b].double-p[a].double)[0];
}
function compare(slices){
  const periods=[0,2,4].map(i=>group(slices.slice(i,i+2)));
  const annual=slices.map(s=>group([s])),all=group(slices);
  const missing=Object.fromEntries(keys.map(k=>[k,slices.reduce((n,x)=>n+x.missing[k],0)]));
  const shortlist=keys.filter(k=>qualifies(periods,k,missing[k]));
  const rolling=[],selected=[];
  for(let i=2;i<slices.length;i++){
    const pick=choose(slices.slice(i-2,i));
    selected.push(...slices[i].books[pick]);
    rolling.push({year:years[i],pick,net:annual[i][pick].net,control:annual[i].base.net});
  }
  return {all,annual,periods,missing,shortlist,rolling,selected:stats(selected),sameDates:group(slices.slice(2)).base};
}

// Apply the aggregate cap to already accepted market-book opportunities.
export function combine(groups,cap=Infinity,accepted=[]){
  const events=new Map(),days=new Map();
  let slots=0,rejected=0,n=0,open=0;
  for(const rows of groups){
    let active=[];
    for(const x of [...rows].sort((a,b)=>a.t-b.t||a.market.localeCompare(b.market)||a.id.localeCompare(b.id))){
      active=active.filter(t=>t>x.t);
      if(active.length>=cap){rejected++;continue;}
      active.push(x.end??Infinity);slots=Math.max(slots,active.length);
      if(x.net==null){open++;continue;}
      n++;
      accepted.push(x);
      const e=events.get(x.end)||[0,0];
      e[0]+=x.net;e[1]+=x.net-x.cost;events.set(x.end,e);
      const d=Math.floor(x.end/day),p=days.get(d)||[0,0];
      p[x.market==='gold'?0:1]+=x.net;days.set(d,p);
    }
  }
  const metrics=[0,1].map(i=>{
    let net=0,peak=0,dd=0;
    for(const [,p] of [...events].sort((a,b)=>a[0]-b[0])){
      net+=p[i];peak=Math.max(peak,net);dd=Math.max(dd,peak-net);
    }
    return {net:round(net),dd:round(dd)};
  });
  const loss=[...days].filter(([,p])=>p[0]<0&&p[1]<0);
  const worst=[...days].map(([d,p])=>[d,p[0]+p[1]]).sort((a,b)=>a[1]-b[1])[0];
  return {n,open,slots,rejected,ordinary:metrics[0],double:metrics[1],bothLossDays:loss.length,
    jointLoss:round(loss.reduce((s,[,p])=>s+p[0]+p[1],0)),worst:worst?[new Date(worst[0]*day*1000).toISOString().slice(0,10),round(worst[1])]:null};
}
export function pause(groups,size){
  const closed=groups.flat().filter(x=>x.net!=null).sort((a,b)=>a.end-b.end||a.id.localeCompare(b.id));
  const history=new Map();
  let i=0;
  return groups.map(rows=>[...rows].sort((a,b)=>a.t-b.t).filter(x=>{
    const cutoff=Math.floor(x.t/day)*day;
    while(i<closed.length&&closed[i].end<cutoff){
      const r=closed[i++],a=history.get(r.market)||[];
      a.push(r.net);
      if(a.length>size)a.shift();
      history.set(r.market,a);
    }
    const a=history.get(x.market)||[];
    return a.length<size||a.reduce((s,n)=>s+n,0)>0;
  }));
}
function report(){
  const data={},out={};
  for(const m of ['gold','nasdaq']){
    data[m]=years.map(y=>read('slice-cross-'+m+'-'+y+'.json'));
    out[m]=compare(data[m]);
    for(const [k,v] of Object.entries(out[m]))console.log('CROSS '+m+' '+k+' '+JSON.stringify(v));
  }
  out.portfolio={};
  for(const key of ['base','candidate']){
    const groups=years.map((_,i)=>Object.entries(data).flatMap(([market,s])=>
      (key==='base'?s[i].books.base:s[i].candidate).map(x=>({...x,market}))));
    if(key==='candidate'){
      const prior=read(new URL('cross-results.json',import.meta.url)).portfolio.candidateSingle;
      const accepted=[];
      if(JSON.stringify(combine(groups,1,accepted))!==JSON.stringify(prior.all))throw Error('Single book drift');
      const detail=new Map();
      for(const market of ['gold','nasdaq'])for(const y of years)
        for(const t of read('slice-records-'+market+'-'+y+'.json'))detail.set(market+'/'+t.id,t);
      const records=accepted.map(x=>{
        const t=detail.get(x.market+'/'+x.id);
        if(!t||t.t!==x.t||!Number.isFinite(t.R)||!Number.isFinite(t.endT)||!Number.isFinite(t.exit)||Math.abs(t.R-x.cost-x.net)>1e-8)throw Error('Invalid closed trade');
        return {...t,r0:Math.abs(t.entry-t.stop),id:'v2-'+t.id};
      });
      if(records.length!==4122||new Set(records.map(x=>x.id)).size!==records.length)throw Error('Incomplete ledger');
      const payload={v:2,desk:'obsidian',since:utc(2021),at:'2026-12-19T00:00:00Z',through:utc(2026,11,19)-1,markets:['xau','nas100'],records};
      fs.writeFileSync('v2.json',JSON.stringify(payload));
      console.log('Verified closed ledger',records.length,prior.all.ordinary.net,fs.statSync('v2.json').size);
      for(const size of [60,30,120]){
        const rows=pause(groups,size);
        const periods=[0,2,4].map(i=>combine(rows.slice(i,i+2),1));
        const pass=periods.every((p,i)=>{
          const c=prior.periods[i];
          return p.n>=c.n/2&&p.ordinary.net>c.ordinary.net&&p.double.net>c.double.net&&p.ordinary.dd<=c.ordinary.dd;
        });
        const result={pass,all:combine(rows,1),periods,annual:rows.map(g=>combine([g],1))};
        out.portfolio['pause'+size]=result;
        console.log('PAUSE '+size+' '+JSON.stringify(result));
      }
    }
    for(const cap of [Infinity,1]){
      const name=key+(cap===1?'Single':'');
      const v={all:combine(groups,cap),annual:groups.map(g=>combine([g],cap)),
         periods:[0,2,4].map(i=>combine(groups.slice(i,i+2),cap))};
      out.portfolio[name]=v;
      console.log('CROSS portfolio '+name+' '+JSON.stringify(v));
    }
  }
  fs.writeFileSync('cross-results.json',JSON.stringify(out,null,2));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  if(process.argv[2]==='report')report();
  else await run(process.argv[2],Number(process.argv[3]));
}
