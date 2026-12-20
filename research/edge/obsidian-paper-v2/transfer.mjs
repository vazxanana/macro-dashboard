import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as K from '../_lib/edgekit.mjs';
import {frames} from '../combo-grid-3/run.mjs';
import {obsidianTrades,OBS_RR} from '../../../council/edge-desks-2.mjs';
import {prepare,replay} from './run.mjs';
import {download,features,parseVix} from './indicators.mjs';
import {regimes,nasFlags} from './filters.mjs';
import {validate} from './gold.mjs';
import {simulate} from './nasdaq.mjs';
import {combine} from './cross.mjs';

const utc=(y,m=0,d=1)=>Date.UTC(y,m,d)/1000;
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const ref=k=>read(new URL(k+'-results.json',import.meta.url));
const years=[2021,2022,2023,2024,2025,2026];

async function slice(market,y){
  const gold=market==='gold',from=utc(y),start=utc(y-1,11),end=y===2026?utc(y,11,19):utc(y+1);
  const bars=await download(y,start,end,gold?'xau':'nas100');
  assert.equal(validate(bars,start,end).sha256,ref(market).coverage[y-2021].sha256);
  const series=features(bars),out={};
  if(gold){
    const H=frames(bars.map(x=>({t:x.time,e:x.time+300,o:x.open,h:x.high,l:x.low,c:x.close})))['1h'];
    const run=time=>{
      const old={...OBS_RR};
      let trades;
      try{
        OBS_RR.g1=6;OBS_RR.g3=time?0:6;
        trades=obsidianTrades({'5m':bars},{from,market:'xau'});
      }finally{Object.assign(OBS_RR,old);}
      const byId=new Map(trades.map(t=>[t.id,t]));
      const rows=prepare(trades,from,end);
      for(const x of rows){
        x.end+=300;
        const t=byId.get(x.id),clock=t.log[0].t;
        if(time&&x.rule==='g3')assert.equal(t.target,null);
        assert.ok(clock<=x.t);
        const i=K.closedCount(H,clock)-1;
        assert.ok(i>=14&&H[i].e<=clock);
        let sum=0;
        for(let j=i-13;j<=i;j++)sum+=Math.max(H[j].h-H[j].l,Math.abs(H[j].h-H[j-1].c),Math.abs(H[j].l-H[j-1].c));
        x.ratio=14*Math.abs(t.entry-t.stop)/sum;
        assert.ok(Number.isFinite(x.ratio));
      }
      return rows.filter(x=>{
        const t=byId.get(x.id),z=series.get(t.log[0].t)?.z;
        return !Number.isFinite(z)||t.side*z<2;
      });
    };
    const rows=run(false);
    out.base=replay(rows,'control');
    out.hour=out.base.filter(x=>x.hour!==6);
    out.atr=replay(rows.filter(x=>x.ratio>.889),'control');
    out.time=replay(run(true),'control');
  }else{
    const vix=regimes(parseVix(fs.readFileSync('vix.csv','utf8')));
    for(const rr of [null,2]){
      const raw=new Map();
      const rows=simulate(bars,from,end,rr,(b,c)=>{
        const trades=obsidianTrades(b,c);
        for(const t of trades)raw.set(t.id,t);
        return trades;
      });
      out[rr?'nas2':'base']=replay(rows.filter(x=>{
        const t=raw.get(x.id),clock=t.log[0].t;
        assert.ok(clock<=t.t);
        const ema=series.get(clock)?.ema;
        return nasFlags(vix(clock),Number.isFinite(ema)?t.side*ema>0:null).qEMA!==false;
      }),'skip09');
    }
  }
  fs.writeFileSync('transfer-'+market+'-'+y+'.json',JSON.stringify(out));
}
function report(){
  const data=years.map(y=>['gold','nasdaq'].map(m=>read('transfer-'+m+'-'+y+'.json')));
  const result={},baseline=new Set();
  for(const key of ['base','atr','hour','time','nas2']){
    const groups=data.map(pair=>pair.flatMap((book,i)=>(book[key]??book.base).map(t=>({...t,market:i?'nasdaq':'gold'}))));
    const accepted=[],all=combine(groups,1,accepted),annual=groups.map(g=>combine([g],1));
    const periods=[0,2,4].map(i=>combine(groups.slice(i,i+2),1));
    if(key==='base'){
      const published=ref('cross').portfolio.candidateSingle;
      assert.deepEqual({all,annual,periods},published);
      for(const t of accepted)baseline.add(t.id);
      const old=read('history/obsidian/v2.json').records;
      assert.equal(old.length,accepted.length);
      assert.equal(baseline.size,old.length);
      for(const t of old)assert.ok(baseline.has(t.id.slice(3)));
    }
    const replacements=accepted.filter(t=>!baseline.has(t.id));
    const pass=periods.every((p,i)=>{
      if(key==='base')return false;
      const b=result.base.periods[i];
      return p.n>=b.n/2&&p.ordinary.net>b.ordinary.net&&p.double.net>Math.max(0,b.double.net)&&p.ordinary.dd<=b.ordinary.dd;
    });
    result[key]={all,annual,periods,pass,replacements:replacements.length,addedNet:replacements.reduce((n,x)=>n+x.net,0)};
    console.log('TRANSFER '+key+' '+JSON.stringify(result[key]));
  }
  fs.writeFileSync('transfer.json',JSON.stringify(result,null,2));
}
if(process.argv[2]==='report')report();
else await slice(process.argv[2],Number(process.argv[3]));
