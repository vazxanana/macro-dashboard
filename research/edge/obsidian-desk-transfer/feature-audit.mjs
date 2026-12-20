// Research-only diagnostic. Input JSON array: {id,market,entryTime,exitTime,grossR,costR,features:{name:{value:boolean,availableAt:number}}}.
// All times use Unix seconds. This is attribution of existing trades, NOT a capacity-aware strategy replay.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
export function audit(rows) {
  const ids=new Set(), groups=new Map();
  function add(key,t) {
    const a=groups.get(key)||[]; a.push(t); groups.set(key,a);
  }
  for(const t of rows) {
    if(typeof t.id!=='string'||ids.has(t.id)||!['XAUUSD','NAS100'].includes(t.market)||![t.entryTime,t.exitTime,t.grossR,t.costR].every(Number.isFinite)||t.exitTime<t.entryTime||t.costR<0) throw Error('Invalid or duplicate trade: '+t.id);
    ids.add(t.id);
  }
  const names=[...new Set(rows.flatMap(t=>Object.keys(t.features||{})))].sort();
  for(const t of rows) {
    const year=new Date(t.entryTime*1000).getUTCFullYear();
    const prefix=t.market+'/'+year+'/';
    add(prefix+'control',t);
    for(const name of names) {
      const f=t.features?.[name];
      if(f && (!Number.isFinite(f.availableAt)||f.availableAt>t.entryTime||typeof f.value!=='boolean')) throw Error('Invalid or future feature: '+t.id+'/'+name);
      add(prefix+name+'/'+(f?String(f.value):'missing'),t);
    }
  }
  return Object.fromEntries([...groups].sort(([a],[b])=>a.localeCompare(b)).map(([key,trades])=>{
    const sorted=[...trades].sort((a,b)=>a.exitTime-b.exitTime||a.id.localeCompare(b.id));
    const metrics=mult=>{
      let net=0,peak=0,dd=0;
      for(const t of sorted){net+=t.grossR-mult*t.costR;peak=Math.max(peak,net);dd=Math.max(dd,peak-net);}
      return {netR:net,meanR:net/sorted.length,closedDrawdownR:dd};
    };
    return [key,{n:sorted.length,normal:metrics(1),doubleCost:metrics(2)}];
  }));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(audit(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))),null,2));
