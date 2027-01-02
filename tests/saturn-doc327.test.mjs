import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>vm.runInNewContext('('+source.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0]+')');
const entry=fn('watchHistoryEntry'),request=fn('watchHistoryRequest'),watch=fn('setupWatchRequest');
test('watch history accepts bounded natural language and the short stop command',()=>{
 assert.equal(watch('Stop watching.'),'stop');
 for(const q of ['What changed?','What changed at the last candle close?','what changed over the last 1 bar'])assert.equal(request(q),1);
 assert.equal(request('Show changes in the last five candles.'),5);
 assert.equal(request('Show me the watch history'),20);
 for(const q of ['What changed over the last 30 candles?','Show changes in the last 0 closes','Show watch history and draw','stop'])assert.equal(request(q),null);
});
test('capture changes in either direction and retain exact prior and current evidence',()=>{
 const items=[{name:'London',location:'row 14'},{name:'NY',location:'page 4'}];
 const before=[{status:'miss',reason:'10 vs 11'},{status:'match',reason:'10 vs 12'}];
 const current={time:123,results:[{status:'match',frame:'15m',reason:'13 vs 11'},{status:'miss',frame:'1h',reason:'13 vs 12'}]};
 assert.equal(entry(items,null,current),null);
 const record=entry(items,before,current);
 assert.equal(record.time,123);
 assert.equal(record.count,2);
 assert.equal(record.facts[0].title,'London · row 14 · 15m');
 assert.equal(record.facts[1].change,'matched → missed');
 before[0].reason='edited';
 assert.equal(record.facts[0].before,'10 vs 11');
 assert.equal(record.facts[0].after,'13 vs 11');
 assert.equal(entry(items,current.results,current).count,0);
});
test('missing verification stays distinct from a miss and large histories retain accurate totals',()=>{
 const items=Array.from({length:50},(_,i)=>({name:'Case '+i,location:'row '+i}));
 const before=items.map(()=>({status:'match'}));
 const record=entry(items,before,{time:123,results:items.map(()=>({status:'unknown',reason:'x'.repeat(900)}))});
 assert.equal(record.count,50);
 assert.equal(record.facts.length,12);
 assert.equal(record.facts[0].change,'matched → unverified');
 assert.equal(record.facts[0].after.length,400);
});
