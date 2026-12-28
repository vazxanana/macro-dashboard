// Independently replay the owner's actual preview functions and conservative fills.
import {timedRead} from '../assets/aureum-twin.mjs';
import endpoint from '../api/twin-pressure.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const dir=process.argv[2],read=f=>readFileSync(join(dir,f));
const [header,...picks]=read('summary.csv').toString().trim().split(/\r?\n/).map(x=>x.split(','));
const csv=['market,utc_close,side,period,gross_bps,net_bps,cost_stress_bps,delay_bps,removed_in_period'];
const results=['market,utc_schedule,period,n,net_mean_bps,trimmed_mean_bps,trimmed_double_cost_bps,positive_count'];
function fill(path,side,width,hold,delay){
  const j=122+delay;
  const entry=path[j][0];
  const unit=path.slice(91,121).reduce((s,r)=>s+r[1]-r[2],0)/30;
  const risk=unit*width;
  let gross;
  for(const [o,h,l,c] of path.slice(j,j+hold)){
    const low=side===1?l-entry:entry-h,high=side===1?h-entry:entry-l;
    if(width&&low<=-risk){gross=Math.min(-risk,side*(o-entry));break;}
    if(width&&high>=risk){gross=risk;break;}
    gross=side*(c-entry);
  }
  return 10000*gross/entry;
}
for(const row of picks){
  const r=Object.fromEntries(header.map((x,i)=>[x,row[i]]));
  if(r.selected!=='1')continue;
  const key={QQQ:'nas100',XAG:'xag',XAU:'xau'}[r.symbol];
  const cost={QQQ:2.4,XAG:7,XAU:3}[r.symbol];
  const text=gunzipSync(read(r.symbol+'-windows.jsonl.gz')).toString();
  const group={jan_aug:[],sep_oct:[],nov_dec:[]};
  for(const line of text.trim().split('\n')){
    const [time,minute,h,flow,path]=JSON.parse(line);
    if(+r.utc_min!==minute||+r.hold!==h)continue;
    const venue=flow.map(([c,v,b],i)=>[(time+(i-120)*60)*1000,0,0,0,c,v,(time+(i-120)*60)*1000+59999,0,0,b]);
    const chart=path.slice(0,121).map(([open,high,low,close],i)=>({time:time+(i-120)*60,open,high,low,close}));
    const summary=endpoint.clockSummary(venue,time);
    const obs=timedRead(chart,summary,key,time+65);
    if(!obs)continue;
    const d=new Date((time+60)*1000),month=d.getUTCMonth()+1;
    const period=month<=8?'jan_aug':month<=10?'sep_oct':'nov_dec';
    assert.equal(obs.hold,h);
    const gross=fill(path,obs.side,+r.width,h,0);
    const lag=fill(path,obs.side,+r.width,h,1)-cost;
    group[period].push([key,d.toISOString(),obs.side,period,gross,gross-cost,gross-2*cost,lag]);
  }
  for(const [period,values] of Object.entries(group)){
    const sorted=[...values].sort((a,b)=>b[5]-a[5]),rest=sorted.slice(3);
    const avg=(rows,i)=>rows.reduce((a,v)=>a+v[i],0)/rows.length;
    assert.equal(values.length,+r[period+'_n']);
    for(const [name,value] of Object.entries({mean:avg(values,5),trim3:avg(rest,5),lag:avg(values,7),trim3stress:avg(rest,6)}))
      assert.ok(Math.abs(value-r[period+'_'+name])<.00001,key+' '+period+' '+name+' '+value);
    for(const v of values)csv.push([...v,Number(!rest.includes(v))].join(','));
    results.push([key,r.utc_min,period,values.length,avg(values,5),avg(rest,5),avg(rest,6),values.filter(v=>v[5]>0).length].join(','));
  }
  const merged=Object.values(group).flat();
  console.log(key,merged.length,'net', (merged.reduce((s,v)=>s+v[5],0)/merged.length).toFixed(3),'after 9 removals',
    (Object.values(group).flatMap(a=>a.sort((x,y)=>y[5]-x[5]).slice(3)).reduce((s,v)=>s+v[5],0)/(merged.length-9)).toFixed(3));
}
writeFileSync(join(dir,'replay.csv'),csv.join('\n')+'\n');
writeFileSync(join(dir,'review.csv'),results.join('\n')+'\n');
