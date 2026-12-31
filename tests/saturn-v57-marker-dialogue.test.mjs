import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';
async function group(query='highlight the previous two supply retests'){
 const p=historyPage();
 assert.ok((await p.ask(query)).ok);
 assert.ok((await p.ask('approve drawing')).ok);
 return p;
}
test('tie, revised window, numbered inspection and follow-up',async()=>{
 const p=await group();
 p.paint();
 assert.deepEqual(p.ops.filter(x=>x[0]==='fillText').map(x=>x[1]),['Retest 1','Retest 2']);
 assert.match((await p.ask('which marker had the biggest move')).text,/Tie.*Marker 1 and Marker 2/);
 assert.match((await p.ask('what about after one candle')).text,/Marker 1 had the biggest move after 1 candle/);
 assert.match((await p.ask('why did it qualify')).text,/high 15/);
 assert.equal((await p.ask('inspect marker three')).ok,false);
 assert.match((await p.ask('inspect marker two')).text,/Marker 2 is a supply/);
 assert.match((await p.ask('what about after two candles')).text,/After 2 candles, price closed/);
});
test('directional comparisons and flat candles',async()=>{
 const p=await group();
 assert.match((await p.ask('which marker had the largest rise after one candle')).text,/No completed marker/);
 assert.match((await p.ask('which marker had the largest drop')).text,/Marker 1 had the largest drop/);
 assert.match((await p.ask('which marker had the smallest move')).text,/Marker 2 had the smallest move/);
});
test('mixed group ranks completed windows only',async()=>{
 const p=await group('highlight the previous three retests');
 assert.match((await p.ask('compare markers after ten bars')).text,/Marker 1.*Marker 2.*Marker 3.*pending/);
 assert.match((await p.ask('which marker had the largest rise')).text,/Marker 2 had the largest rise.*1 pending/);
});
