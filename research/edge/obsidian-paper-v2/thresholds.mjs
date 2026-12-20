import fs from 'node:fs';
import assert from 'node:assert/strict';
import {features,measure} from './overall.mjs';
import {flags} from './confluence-grid.mjs';
import {aggregate} from './oscillators.mjs';
import {reading} from './vwap.mjs';
import {review} from './trend-volume.mjs';

export function grid(){
  const settings=[];
  for(const tail of [.2,.25,.3])for(const mid of [.5,.75,1])for(const far of [1.25,1.5,1.75])
    for(const rsi of [-5,0,5])for(const wrong of [-.25,0,.25])settings.push({tail,mid,far,rsi,wrong});
  return settings;
}
function choices(rows){
  const tables=[0,300,600].map(age=>features(rows,age));
  const states=tables.map(t=>new Map(rows.map(x=>[x,{fixed:t.get(x).bits!==0||t.get(x).hits.has('16/70'),keys:new Set()}])));
  for(const market of ['gold','nasdaq']){
    const {closes}=JSON.parse(fs.readFileSync('ema-'+market+'.json'));
    const index=new Map(closes.map((x,i)=>[x[0]+300,i]));
    for(const frame of market==='gold'?[5,60]:[15,60]){
      const b=aggregate(closes,frame),span=frame*60;
      const idx=new Map(b.map((x,i)=>[x[0]+span,i]));
      for(const x of rows)if(x.market===market)for(const [j,map] of states.entries()){
        const t=x.t-j*300,i=idx.get(Math.floor(t/span)*span);
        const state=map.get(x);
        if(!(i>=50)||state.fixed)continue;
        const v=reading(closes,index.get(t)??-1,t,48,x.direction);
        const hit=(key,settings)=>flags(b,i,x.direction,+key.split('-')[1],v,settings).includes(key);
        if(frame===60&&market==='nasdaq')state.fixed=hit('fail-6-turn',{});
        if(frame===60&&market==='gold')for(const far of [1.25,1.5,1.75])
          if(hit('inside-12-far',{far}))state.keys.add('far'+far);
        if(frame===5)for(const mid of [.5,.75,1])
          if(hit('fail-12-mid',{mid}))state.keys.add('mid'+mid);
        if(frame===5)for(const tail of [.2,.25,.3])for(const wrong of [-.25,0,.25])
          if(hit('weak-12-wrong',{tail,wrong}))state.keys.add('gold'+tail+'/'+wrong);
        if(frame===15)for(const tail of [.2,.25,.3])for(const rsi of [-5,0,5])
          if(hit('weak-12-against',{tail,rsi}))state.keys.add('nas'+tail+'/'+rsi);
      }
    }
  }
  return states;
}
export function study(selected,data){
  const states=choices(selected.flat());
  review(selected,data,true,simulate=>{
    for(const [id,params] of grid().entries()){
      const {tail,mid,far,rsi,wrong}=params;
      const keys=['far'+far,'mid'+mid,'gold'+tail+'/'+wrong,'nas'+tail+'/'+rsi];
      const runs=states.map((map,j)=>{
        const gs=simulate(x=>{
          const s=map.get(x);
          return s.fixed||keys.some(k=>s.keys.has(k));
        });
        const {rows,...m}=measure(gs),{rows:_,...early}=measure(gs.slice(0,4));
        if(id===121)assert.equal(m.net,[581.31237,508.52128,506.82331][j]);
        return {...m,early,annual:gs.map(g=>+g.reduce((s,x)=>s+(x.net??0),0).toFixed(5))};
      });
      console.log(JSON.stringify({id,params,runs}));
    }
  });
}
