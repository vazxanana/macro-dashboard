// Rebuild bounded, as-of inputs from the archived reference for an offline comparison only.
// Never import this tool into a runner: the reference ledger is used to reproduce the reference paper state.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import {parseVix} from './indicators.mjs';
import {evaluateFreshMarketOpen,runCombinedDemoOpen} from './v3-combined-market-open.mjs';
import {DEMO_HOST} from '../../../council/obsidian-v3-demo-guard.mjs';

const root=process.argv[2];assert.ok(root);
const bytes=name=>fs.readFileSync(path.join(root,name));
const json=name=>JSON.parse(bytes(name));
const hash=b=>createHash('sha256').update(b).digest('hex');
assert.equal(hash(bytes('v3-combined.json')),'043c34464cc581913cf82101089dac45bad2dbcaf4fc47a2e451fb94b55dcb59');
const ledger=json('v3-combined.json').records;
const assets={xau:'gold',nas100:'nasdaq'}, instruments={xau:'XAU_USD',nas100:'NAS100_USD'};
const raw={}, overlays={}, periodBook={}, baseBook={};
for(const [symbol,market] of Object.entries(assets)){
  raw[symbol]=json('raw/'+symbol+'.json');
  const ema=json('ema-'+market+'.json');
  overlays[market]=ema.closes;
  assert.deepEqual(raw[symbol].map(b=>[b.time,b.close,b.high,b.low,b.volume]),
    ema.closes.filter(x=>x[0]>=raw[symbol][0].time&&x[0]<=raw[symbol].at(-1).time));
  const history=ema.hashes.map((h,i)=>{
    const y=2020+i, f=json('periods-'+market+'-'+y+'.json');
    assert.equal(f.hash,h);assert.equal(f.vix,hash(bytes('vix.csv')));
    return f.books[market==='gold'?'stoch_21_90':'base'].map(i=>f.rows[i]);
  });
  const dir=x=>x.direction;
  periodBook[market]=history.flat().filter(x=>market!=='gold'||x.hour!==6);
  baseBook[market]=history.at(-1).map(x=>({...x,dir:dir(x)}));
}
const big=json('signals-nasdaq-2026.json');
assert.equal(big.hash,json('periods-nasdaq-2026.json').hash);
const a=new Map(json('daily-nas100.json').rows.map(x=>[x[0],x[4]]));
const b=new Map(json('daily-spx500.json').rows.map(x=>[x[0],x[4]]));
const daily=[...a].filter(([t,p])=>p>0&&b.get(t)>0&&![0,6].includes(new Date(t*1000).getUTCDay()))
  .map(([t,p])=>[t,p,b.get(t)]).sort((a,b)=>a[0]-b[0]);
const vix=parseVix(bytes('vix.csv').toString('utf8'));
const idOrder=(a,b)=>a.end-b.end||a.id.localeCompare(b.id);
const risk=(p,d)=>Math.round(p/d);
function at(edge){
  const frames={}, base={}, overlayHistory={};
  for(const [s,k] of Object.entries(assets)){
    const i=raw[s].findIndex(x=>x.time===edge);assert.ok(i>=0);
    frames[s]={source:'OANDA',instrument:instruments[s],
      closed:raw[s].slice(0,i).map(x=>({...x,complete:true})),
      open:{time:edge,price:raw[s][i].open,receivedAt:edge*1000+25}};
    overlayHistory[k]=overlays[k].slice(0,overlays[k].findIndex(x=>x[0]>=edge));
    base[k]={through:edge,closed20:periodBook[k].filter(x=>x.net!=null&&x.end<edge).sort(idOrder).slice(-20),
      occupiedSides:baseBook[k].filter(x=>x.t<edge&&(x.end==null||x.end>edge)).map(x=>x.dir)};
  }
  const earlier=ledger.filter(x=>x.t<edge), last=earlier.filter(x=>x.endT+300<=edge).sort((a,b)=>b.endT-a.endT)[0];
  return {frames,overlayHistory,bigForTime:t=>big.signals.big.filter(x=>x[0]+300<=t),
    model:{revision:'043c34464cc5',base,vix,nasdaqSpx:daily.filter(x=>x[0]+86400<=edge),paper:{
      through:edge,open:earlier.some(x=>x.endT+300>edge),
      lastClose:last?{t:last.endT+300,market:assets[last.market],direction:last.side}:null}},
    contract:{xau:{tickSize:0.01},nas100:{tickSize:0.01}},now:edge*1000+50};
}
const sample=ledger.filter(x=>x.t>=Date.UTC(2026,11,1)/1000);
const trials=[],expectations=[];
for(const [i,t] of sample.entries()){
  const input=at(t.t);
  const x=evaluateFreshMarketOpen(input);
  const limit=/\blimit\b/i.test(t.log[0].text);
  const isMatch=x.state==='candidate'&&t.id==='v3-'+x.signal.id&&
    [t.entry,t.stop,t.target].map(v=>risk(v,0.01)).every((v,k)=>v===[x.signal.entry,x.signal.stop,x.signal.target][k]);
  trials.push({market:t.market,rule:t.kind,time:t.t,kind:limit?'limit':'market',result:x.state,reason:x.reason??null,match:isMatch});
  if(isMatch)expectations.push({input,signal:x.signal,i});
}
assert.equal(trials.length,23);
assert.equal(trials.filter(x=>x.match&&x.kind==='market').length,17);
assert.equal(trials.filter(x=>x.kind==='limit'&&x.result!=='candidate').length,5);
assert.equal(trials.filter(x=>x.market==='xau'&&x.reason==='opening-feed-not-ready').length,1);
assert.ok(trials.every(x=>x.result!=='candidate'||x.match));
const simulated=[];
for(const market of Object.keys(assets)){
  const t=expectations.find(x=>x.signal.market===market);if(!t)continue;
  const {input,signal}=t, now=input.now;
  const info={accountId:'123',host:DEMO_HOST,environment:'demo',tradeAuthorized:true,grantDemoOnly:true,
    position:[],positions:[],orders:[],reconciledAt:now,market,symbolId:7,minProtectionTicks:1,
    quote:{bid:signal.entry-1,ask:signal.entry+1,at:now},currency:'USD',balanceMicros:10_000_000_000,
    equityMicros:10_000_000_000,stepVolume:100,minVolume:100,maxVolume:10000,tickValueMicrosPerStep:200,tickSize:0.01};
  const readSettings=()=>({armed:true,halted:false,armedAt:now-60000,accountId:'123',riskBps:25});
  let submitted=0;
  let claimed=false;
  const journal={claim:()=>{if(claimed)return false;claimed=true;return true;},confirm:()=>true};
  const broker={snapshot:()=>info,submitProtectedMarket:o=>{
    submitted++;
    const sign=o.side==='buy'?1:-1;
    return {accountId:'123',host:DEMO_HOST,positionId:'56',symbolId:o.symbolId,side:o.side,reconciled:true,
      filledVolume:o.volume,fill:signal.entry,stop:signal.entry-sign*o.lossTicks,target:signal.entry+sign*o.profitTicks};
  }};
  const deps={broker,journal,readSettings,clock:()=>now};
  assert.equal((await runCombinedDemoOpen(input,deps)).state,'confirmed');
  assert.equal((await runCombinedDemoOpen(input,deps)).reason,'duplicate-or-unresolved');assert.equal(submitted,1);
  assert.equal((await runCombinedDemoOpen(input,{...deps,broker:{...broker,snapshot:()=>({...info,tickSize:0.1})}})).reason,
    'broker-unavailable');assert.equal(submitted,1);
  simulated.push({market,confirmed:submitted});
}
assert.equal(simulated.length,2);
console.log(JSON.stringify({trials,simulated},null,2));
