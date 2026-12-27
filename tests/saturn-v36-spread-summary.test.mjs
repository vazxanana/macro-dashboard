import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeSpread}=createRequire(import.meta.url)('../assets/pet-tasks.js');
test('Spread distinguishes repeated rows in one file from matches in multiple files',()=>{
 const summary=describeSpread({shared:[{t:'ema',n:20,count:2,rows:[5,1,3]}],single:[{t:'sma',n:8,count:1,rows:[2,4]}],divergent:[5,2,5]});
 assert.match(summary,/EMA 20 \(2 file labels, rows 1, 3, 5\)/);
 assert.match(summary,/SMA 8 \(1 file label, rows 2, 4\)/);
 assert.match(summary,/different periods across file labels in rows 2, 5/i);
 assert.doesNotMatch(summary,/consensus|recommend|advice|agreement/i);
});
test('Spread emits only approved study fields and positive row numbers',()=>{
 const payload='private-file.pdf';
 const sample={t:'wma',n:55,count:1,rows:[3,payload,0],filename:payload,excerpt:payload};
 const summary=describeSpread({single:[sample,{...sample,t:payload},{...sample,n:payload},{...sample,count:payload}],divergent:[payload],filename:payload});
 assert.equal(summary,'WMA 55 (1 file label, row 3).');
});
test('Spread handles absent, malformed and empty findings without disclosing raw values',()=>{
 for(const sample of [null,{}, {shared:[null,{t:'ema',n:1,count:2,rows:[1,2]}],single:[],divergent:[]}]){
  assert.match(describeSpread(sample),/no matching periods/i);
 }
});
