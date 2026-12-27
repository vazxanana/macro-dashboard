import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeOmittedCosts}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const targets=[{market:'xau',frame:'1h'},{market:'xag',frame:'30m'},{market:'xau',frame:'4h'}];
const row={t:'ema',n:20,extra:2,shortfall:1,space:[],incompatible:[]};
test('Omitted cost summary reports independent costs and shortfalls without aggregating alternatives',()=>{
 const reply=describeOmittedCosts([row,{...row,n:40,extra:1,shortfall:0}],targets);
 assert.match(reply,/each omitted period considered separately.*EMA 20, needs 2 additions, short by 1 addition\. EMA 40, needs 1 addition\./i);
 assert.doesNotMatch(reply,/short by 0|total/i);
});
test('Omitted cost summary distinguishes incompatible intervals from exhausted capacity',()=>{
 const reply=describeOmittedCosts([{...row,incompatible:[2,1],space:[0]}],targets);
 assert.match(reply,/EMA 20, no exact duration match on gold 4h, silver 30m, no chart space on gold 1h/i);
 assert.doesNotMatch(reply,/needs|short by/i);
 assert.match(describeOmittedCosts([{...row,space:[2]}],targets),/no chart space on gold 4h.*needs 2 additions/i);
});
test('Omitted cost summary handles complete source coverage',()=>{
 assert.match(describeOmittedCosts([],targets),/no source periods were omitted/i);
});
