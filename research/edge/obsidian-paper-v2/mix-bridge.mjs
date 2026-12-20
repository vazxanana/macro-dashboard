import fs from 'node:fs';
import assert from 'node:assert/strict';
import {obsidianTrades,OBS_RR} from '../../../council/edge-desks-2.mjs';
import {COST} from '../obsidian-forward/run.mjs';
import {download,parseVix} from './indicators.mjs';
import {validate} from './gold.mjs';
import {prior,indicators,rules} from './periods.mjs';
import {eligible} from './nasdaq.mjs';
import {replay} from './run.mjs';
import {evaluate} from './mix-paper.mjs';
const date=(y,m=0,d=1)=>Date.UTC(y,m,d)/1000;
const start=date(2026,11,21),cutoff=date(2026,11,19);
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const local=file=>read(new URL(file,import.meta.url));
const vix=prior(parseVix(fs.readFileSync('vix.csv','utf8')));
function describe(b,i,side){
  if(i==null||i<100)return {};
  const f={};
  for(const n of [8,10,12,14,16]){
    let count=0;
    for(let j=i;j>i-8;j--){
      const prior=b.slice(j-n,j),bar=b[j];
      const level=side>0?Math.min(...prior.map(x=>x.low)):Math.max(...prior.map(x=>x.high));
      if(side>0?bar.low<level&&bar.close>level:bar.high>level&&bar.close<level)count++;
      const span=i-j+1;
      if([4,6,8].includes(span))f[n+'_'+span]=count;
    }
  }
  return f;
}

function comparator(){
  const read=k=>new Map(JSON.parse(fs.readFileSync('history/research/daily/'+k+'.json','utf8')).rows.map(r=>[r[0],r[4]]));
  const own=read('nas100');
  const keys=['spx500'];
  const series=keys.map(read),pairs=[];
  for(const [t,p] of own){
    if([0,6].includes(new Date(t*1000).getUTCDay()))continue;
    const values=series.map(a=>a.get(t));
    if(!values.every(v=>v>0))continue;
    const c=values[0];
    pairs.push({t,p,c});
  }
  pairs.sort((a,b)=>a.t-b.t);
  return (time,side)=>{
    const i=pairs.findLastIndex(x=>x.t+86400<=time);
    if(i<5||time-pairs[i].t>5*86400)return {};
    const v={};
    for(const n of [1,3,5]){
      v['own'+n]=side*Math.sign(pairs[i].p-pairs[i-n].p);
      v['other'+n]=side*Math.sign(pairs[i].c-pairs[i-n].c);
    }
    return v;
  };
}

const compare=comparator();
function goldPaper(trades,from,to){
  return trades.filter(x=>x.t>=from&&x.t<to&&['obsidian-g1','obsidian-g2','obsidian-g3'].includes(x.kind)).map(x=>{
    const risk=x.side*(x.entry-x.stop),open=x.status==='open';
    assert.ok(x.market==='xau'&&risk>0&&[1,-1].includes(x.side)&&x.id);
    assert.ok(open||(Number.isFinite(x.R)&&Number.isInteger(x.endT)&&x.endT>=x.t));
    return {t:x.t,id:x.id,hour:new Date(x.t*1000).getUTCHours(),key:'xau:'+x.side,
      cost:COST.xau(x)/risk,end:open?Infinity:x.endT+300};
  }).sort((a,b)=>a.t-b.t||a.id.localeCompare(b.id));
}
async function produce(market,from,to,historicalYear,source){
  const gold=market==='gold',sym=gold?'xau':'nas100';
  const warm=historicalYear?date(historicalYear-1,11):date(2026,10);
  const key=historicalYear||('paper-'+to);
  const bars=source??await download(key,warm,to,sym);
  const check=validate(bars,warm,to);
  if(historicalYear)assert.equal(check.sha256,local(market+'-results.json').coverage[historicalYear-2021].sha256);
  console.log('FEED',market,check.count,check.sha256,bars.at(-1).time+300);
  const save={...OBS_RR};
  let trades;
  try{
    if(gold)OBS_RR.g1=OBS_RR.g3=6;
    trades=obsidianTrades({'5m':bars},{from,market:sym});
  }finally{Object.assign(OBS_RR,save);}
  const raw=new Map(trades.map(x=>[x.id,x]));
  const rows=gold?goldPaper(trades,from,to):eligible(trades,from,to,null);
  const at=new Map(bars.map((b,i)=>[b.time+300,i]));
  const clock=x=>raw.get(x.id).log[0].t;
  const series=indicators(bars,new Set(rows.map(clock)));
  const passed=rows.filter(x=>{
    const t=raw.get(x.id),time=clock(x);
    if(time<from)return false;
    assert.ok(time<=x.t&&series.has(time),'Missing signal candle '+x.id);
    const flags=rules(gold,series.get(time),vix(time),t.side,Math.abs(t.entry-t.stop));
    const flag=flags[gold?'stoch_21_90':'base'];
    assert.equal(typeof flag,'boolean','Missing gate for '+x.id);
    return flag;
  });
  const events=[];
  for(const x of replay(passed,gold?'control':'skip09')){
    if(gold&&x.hour===6)continue;
    const t=raw.get(x.id),signal=clock(x),i=at.get(signal);
    const avg=n=>bars.slice(i-n+1,i+1).reduce((a,b)=>a+b.high-b.low,0)/n;
    const extra=gold?{}:compare(signal,t.side);
    const e={type:'entry',market,t:x.t,signal,id:x.id,cost:x.cost,sweeps:describe(bars,i,t.side)['12_6'],vol:avg(12)/avg(96),own3:extra.own3,other3:extra.other3};
    events.push(e);
    if(Number.isFinite(x.end)){
      assert.ok(x.end<=to);
      events.push({type:'exit',t:x.end,id:x.id,grossR:t.R});
    }
  }
  return events;
}
async function stream(from,to,y){
  const groups=[];
  for(const k of ['gold','nasdaq'])groups.push(await produce(k,from,to,y));
  return groups.flat().sort((a,b)=>a.t-b.t||(a.type!==b.type?(a.type==='exit'?-1:1):
    (a.market||'').localeCompare(b.market||'')||a.id.localeCompare(b.id)));
}

function last20(events){
  const entries=new Map(),h={gold:[],nasdaq:[]};
  for(const x of events){
    if(x.type==='entry')entries.set(x.id,x);
    else{
      const e=entries.get(x.id);
      h[e.market].push([x.t,x.grossR-e.cost,e.cost]);
    }
  }
  return {gold:h.gold.slice(-20),nasdaq:h.nasdaq.slice(-20)};
}
async function verifyPrefix(){
  const from=date(2026,11,1),mid=date(2026,11,10),warm=date(2026,10);
  for(const market of ['gold','nasdaq']){
    const sym=market==='gold'?'xau':'nas100';
    const fresh=await download('check-'+cutoff,warm,cutoff,sym);
    const cached=read('.paper-bars/'+sym+'-2026.json').filter(b=>b.time>=warm);
    const prices=bars=>bars.map(b=>[b.time,b.open,b.high,b.low,b.close,b.volume]);
    assert.ok(JSON.stringify(prices(fresh))===JSON.stringify(prices(cached)),'Recent candles differ '+market);
    const prefix=await produce(market,from,mid,null,fresh.filter(b=>b.time<mid));
    const later=await produce(market,from,cutoff,null,fresh);
    const earlier=later.filter(x=>x.type==='entry'?x.t<mid:x.t<=mid);
    assert.ok(prefix.length>0&&later.length>prefix.length);
    assert.deepEqual(earlier,prefix);
    console.log('PREFIX',market,fresh.length,prefix.length,later.length);
  }
}
const seed=local('mix-seed.json');
if(process.argv[2]==='verify'){
  const history=await stream(date(2025),date(2026),2025);
  const events=await stream(date(2026),cutoff,2026);
  assert.deepEqual(last20(events),seed);
  await verifyPrefix();
  const out=evaluate(last20(history),events,date(2026));
  console.log('CHECK',JSON.stringify(out));
  assert.deepEqual(out.results.map(x=>+x.net.toFixed(5)),[131.06943,121.93176,117.29985,111.67005]);
}else{
  const until=read('history/obsidian/desk.json').through;
  assert.ok(Number.isInteger(until)&&until<=Date.now()/1000);
  const end=Math.floor(until/300)*300;
  const events=end>start?await stream(start,end):[];
  const result={through:until,mode:'paper',status:end<=start?'waiting':'replay',...evaluate(seed,events)};
  console.log('PAPER',JSON.stringify(result));
  fs.writeFileSync('paper-events.jsonl',events.map(x=>JSON.stringify(x)).join('\n')+'\n');
  fs.writeFileSync('paper-score.json',JSON.stringify(result,null,2));
}
