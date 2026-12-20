import fs from 'node:fs';
import assert from 'node:assert/strict';
import {stacks,flags} from './confluence-grid.mjs';
import {pack} from './subsets.mjs';
import {aggregate} from './oscillators.mjs';
import {measure} from './overall.mjs';

// Frozen historical V3 release. The desk uses the existing one-position allocator.
export function combined(selected,data){
  let records;
  stacks(selected,data,false,(rows,tables,masks,simulate)=>{
    const blocked=new Set(rows.filter(x=>pack(masks[0].get(x)??0,tables[0].get(x))));
    assert.equal(measure(simulate(x=>blocked.has(x))).net,581.31237);
    for(const market of ['gold','nasdaq']){
      const {closes}=JSON.parse(fs.readFileSync('ema-'+market+'.json'));
      for(const frame of market==='gold'?[15,60]:[15]){
        const b=aggregate(closes,frame),span=frame*60;
        const idx=new Map(b.map((x,i)=>[x[0]+span,i]));
        const n=market==='nasdaq'?12:frame===15?7:20;
        const target=market==='nasdaq'?'weak-12-hot':'fail-'+n+(frame===15?'-mid':'-hot');
        for(const x of rows)if(x.market===market&&!blocked.has(x)){
          const i=idx.get(Math.floor(x.t/span)*span);
          if(i>=50&&flags(b,i,x.direction,n,null,{hot:25}).includes(target))blocked.add(x);
        }
      }
    }
    const {rows:picks,...m}=measure(simulate(x=>blocked.has(x)));
    assert.deepEqual(m,{n:1534,net:610.25793,dd:12.13047,stress:547.96462,stressDD:12.85618});
    records=picks;
  });
  return records;
}
