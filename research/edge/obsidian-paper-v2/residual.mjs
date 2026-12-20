import fs from 'node:fs';
import {stacks,flags} from './confluence-grid.mjs';
import {pack} from './subsets.mjs';
import {aggregate} from './oscillators.mjs';
import {reading} from './vwap.mjs';
import {measure} from './overall.mjs';
import assert from 'node:assert/strict';

export function study(selected,data,check=false){
  stacks(selected,data,false,(rows,tables,masks,simulate)=>{
    const refs=tables.map((t,j)=>{
      const blocked=new Set(rows.filter(x=>pack(masks[j].get(x)??0,t.get(x))));
      const groups=simulate(x=>blocked.has(x));
      const m=measure(groups);
      assert.equal(m.net,[581.31237,508.52128,506.82331][j]);
      return {blocked,annual:groups.map(g=>measure([g]).net)};
    });
    const picks=['gold/15/fail-6-mid','gold/15/fail-12-mid','gold/60/fail-24-hot','nasdaq/15/weak-12-hot'];
    const pools=new Map();
    function report(hits,label){
      const runs=refs.map(({blocked,annual},j)=>{
        const gs=simulate(x=>blocked.has(x)||hits[j].has(x));
        const {rows:_,...m}=measure(gs);
        const delta=gs.map((g,i)=>+(g.reduce((s,x)=>s+(x.net??0),0)-annual[i]).toFixed(5));
        return {...m,delta};
      });
      console.log(JSON.stringify({...label,runs}));
    }
    const variants=[];
    if(check)for(const fast of [5,6,7])for(const slow of [20,24,28])for(const hot of [25,30,35])
      variants.push({fast,slow,hot,all:refs.map(()=>new Set()),pair:refs.map(()=>new Set())});
    for(const market of ['gold','nasdaq']){
      const {closes}=JSON.parse(fs.readFileSync('ema-'+market+'.json'));
      const index=new Map(closes.map((x,i)=>[x[0]+300,i]));
      for(const frame of [5,15,60]){
        if(check&&(frame===5||market==='nasdaq'&&frame===60))continue;
        const b=aggregate(closes,frame),span=frame*60;
        const idx=new Map(b.map((x,i)=>[x[0]+span,i])),sets=new Map();
        for(const x of rows)if(x.market===market)for(let j=0;j<3;j++){
          if(refs[j].blocked.has(x))continue;
          const t=x.t-j*300,i=idx.get(Math.floor(t/span)*span);
          if(!(i>=50))continue;
          const v=reading(closes,index.get(t)??-1,t,48,x.direction);
          if(check){
            for(const {fast,slow,hot,all,pair} of variants){
              const n=market==='nasdaq'?12:frame===15?fast:slow;
              const target=market==='nasdaq'?'weak-12-hot':'fail-'+n+(frame===15?'-mid':'-hot');
              if(flags(b,i,x.direction,n,v,{hot}).includes(target)){
                all[j].add(x);
                if(frame===15)pair[j].add(x);
              }
            }
            continue;
          }
          for(const n of [6,12,24])for(const key of flags(b,i,x.direction,n,v)){
            if(!sets.has(key))sets.set(key,[new Set(),new Set(),new Set()]);
            sets.get(key)[j].add(x);
          }
        }
        for(const [key,hits] of sets)if(hits[0].size>=15){
          const name=[market,frame,key].join('/');
          if(picks.includes(name))pools.set(name,hits);
          report(hits,{key,market,frame});
        }
      }
    }
    if(check){
      for(const {fast,slow,hot,all,pair} of variants){
        report(all,{fast,slow,hot});
        if(slow===24)report(pair,{fast,slow:null,hot});
      }
      return;
    }
    for(let bits=1;bits<16;bits++){
      const chosen=picks.filter((_,i)=>bits&(1<<i));
      const hits=refs.map((_,j)=>new Set(chosen.flatMap(k=>[...pools.get(k)[j]])));
      report(hits,{bits,chosen});
    }
  });
}
