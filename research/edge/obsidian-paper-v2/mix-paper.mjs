import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const inception=Date.UTC(2026,11,21)/1000;
const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',hourCycle:'h23',hour:'2-digit',minute:'2-digit'});
const models=['sweep','LNV'];
export function evaluate(seed,events,start=inception){
  const closed=new Set(),entries=new Map();
  const portfolios=[1,2].flatMap(mult=>models.map(model=>({model,mult,active:null,ids:new Set(),net:0,peak:0,dd:0,n:0})));
  const history=new Map();
  for(const market of ['gold','nasdaq']){
    const h=seed[market];
    assert.equal(h.length,20);
    assert.ok(h.every(([end,net,cost],i)=>end<start&&(!i||end>=h[i-1][0])&&Number.isFinite(net)&&cost>0));
    history.set(market,h.map(([,net,cost])=>({net,cost})));
  }
  let previous=start,pending=[],lastEntry;
  for(const e of events){
    assert.ok(Number.isInteger(e.t)&&e.t>=previous&&typeof e.id==='string'&&e.id);
    if(e.t!==previous){
      for(const row of pending.sort((a,b)=>a.id.localeCompare(b.id))){
        const h=history.get(row.market);h.shift();h.push(row);
      }
      pending=[];lastEntry=null;
    }
    previous=e.t;
    if(e.type==='exit'){
      assert.ok(!lastEntry,'Exits precede entries at equal timestamps');
      const x=entries.get(e.id);
      assert.ok(x&&!closed.has(e.id)&&Number.isFinite(e.grossR)&&e.t>x.t);
      closed.add(e.id);
      pending.push({...x,net:e.grossR-x.cost});
      for(const p of portfolios)if(p.active===e.id){
        p.net+=e.grossR-p.mult*x.cost;
        p.peak=Math.max(p.peak,p.net);p.dd=Math.max(p.dd,p.peak-p.net);
        p.n++;p.active=null;
      }
    }else{
      assert.ok(e.type==='entry'&&!entries.has(e.id)&&history.has(e.market));
      assert.ok(Number.isInteger(e.signal)&&e.signal>=start&&e.signal<=e.t);
      assert.ok(Number.isFinite(e.cost)&&e.cost>0&&Number.isFinite(e.vol)&&e.vol>=0);
      assert.ok(Number.isInteger(e.sweeps)&&e.sweeps>=0&&e.sweeps<=6);
      if(e.market==='nasdaq')assert.ok([e.own3,e.other3].every(x=>[-1,0,1].includes(x)));
      if(lastEntry)assert.ok((lastEntry.market.localeCompare(e.market)||lastEntry.id.localeCompare(e.id))<0);
      lastEntry=e;entries.set(e.id,e);
      const time=clock.format(e.t*1000);
      const skip=(time>='07:30'&&time<'08:30')||e.vol>2.5||
        (e.market==='nasdaq'&&e.own3>0&&e.other3<0);
      for(const p of portfolios){
        if(p.active||e.sweeps>=2||(p.model==='LNV'&&skip))continue;
        if(history.get(e.market).reduce((a,v)=>a+v.net-(p.mult-1)*v.cost,0)<0)continue;
        p.active=e.id;p.ids.add(e.id);
      }
    }
  }
  const [a,b]=portfolios;
  const differences=[...a.ids,...b.ids].filter(k=>a.ids.has(k)!==b.ids.has(k)).length;
  const enough=Math.min(a.n,b.n)>=100&&differences>=20;
  return {differences,enough,review:enough&&b.net>a.net&&b.dd<=a.dd&&portfolios[3].net>portfolios[2].net,
    results:portfolios.map(({ids,peak,...p})=>({...p,entries:ids.size}))};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const seed=JSON.parse(fs.readFileSync(new URL('mix-seed.json',import.meta.url)));
  const events=fs.readFileSync(process.argv[2],'utf8').split(/\r?\n/).filter(Boolean).map(s=>JSON.parse(s));
  console.log(JSON.stringify(evaluate(seed,events),null,2));
}
