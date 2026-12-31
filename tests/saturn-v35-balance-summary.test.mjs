import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeBalance}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const targets=[{market:'xau',frame:'1h'},{market:'xag',frame:'30m'},{market:'xau',frame:'4h'}];
const fit={kept:[{t:'ema',n:20},{t:'sma',n:40}],omitted:[{t:'hma',n:9}],cost:3};
test('Balance summary identifies retained and excluded charts and includes study and budget details',()=>{
 const reply=describeBalance({indices:[2,1],fit,score:4},targets,5);
 assert.match(reply,/coverage, 2 study periods on 2 charts for 4 total matches.*included, gold 4h, silver 30m.*excluded, gold 1h/i);
 assert.match(reply,/kept, EMA 20, SMA 40.*omitted, HMA 9.*across 2 charts.*remaining budget, 2/i);
});
test('Balance summary describes one pair and no excluded charts',()=>{
 const single={kept:[{t:'wma',n:16}],omitted:[],cost:0};
 const reply=describeBalance({indices:[0],fit:single,score:1},targets.slice(0,1),0);
 assert.match(reply,/coverage, 1 study period on 1 chart for 1 total match\. included, gold 1h\. excluded, none.*kept, WMA 16.*remaining budget, 0/i);
});
