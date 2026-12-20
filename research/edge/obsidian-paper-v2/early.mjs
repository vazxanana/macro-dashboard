import fs from 'node:fs';
import assert from 'node:assert/strict';
import {combine} from './cross.mjs';
const years=[2015,2016,2017];
const data=years.map(y=>['gold','nasdaq'].map(m=>JSON.parse(fs.readFileSync('periods-'+m+'-'+y+'.json'))));
assert.equal(new Set(data.flat().map(x=>x.vix)).size,1);
const result={};
for(const matched of [false,true])for(const [id,gold,nasdaq,hour] of [
  ['base','base','base',false],['hour','base','base',true],
  ['leader','stoch_21_90','base',true],['neighbor','stoch_34_90','base',true],
  ['locked','stoch_21_90','vw_48_fade',false]]){
  const groups=data.map(pair=>pair.flatMap((s,i)=>s[matched?'matched':'books'][i?nasdaq:gold].map(j=>s.rows[j]).filter(t=>!(hour&&!i&&t.hour===6))));
  const key=id+(matched?'Matched':'');
  result[key]={all:combine(groups,1),annual:groups.map(g=>combine([g],1))};
}
result.coverage=data.map(row=>row.map(x=>({excluded:x.excluded,hash:x.hash,vix:x.vix})));
for(const [k,v] of Object.entries(result))console.log('EARLY '+k+' '+JSON.stringify(v));
fs.writeFileSync('early-results.json',JSON.stringify(result,null,2));
