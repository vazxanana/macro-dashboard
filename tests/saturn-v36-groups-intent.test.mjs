import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {bestDueIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const request=(size,limit)=>'Find the best '+size+' due charts for shared durations with up to '+limit+([1,'one'].includes(limit)?' addition.':' additions!');
test('Best due group requests accept words and digits for group size and budget',()=>{
 const words=['one','two','three','four','five','six','seven','eight'];
 for(let size=2;size<=4;size++)for(let limit=1;limit<=8;limit++)
  for(const s of [size,words[size-1]])for(const n of [limit,words[limit-1]])
   assert.deepEqual(bestDueIntent(request(s,n)),{mode:'bestGroup',size,limit});
});
test('Due group selection maps one-based choices to zero-based indices',()=>{
 for(let n=1;n<=10;n++)assert.deepEqual(bestDueIntent('PREVIEW DUE GROUP '+n+'?'),{mode:'groupPick',index:n-1});
 for(const bad of ['0','11','02','1.5','2 then apply'])assert.equal(bestDueIntent('preview due group '+bad),null);
});
test('Best due groups reject out-of-range, incomplete and chained commands',()=>{
 for(const size of [1,5,'one','five','03'])assert.equal(bestDueIntent(request(size,3)),null);
 for(const limit of [0,9,'zero','nine','02'])assert.equal(bestDueIntent(request(2,limit)),null);
 for(const text of [null,{},42,'','preview due group','do not preview due group 2',request(3,4)+' Apply now'])
  assert.equal(bestDueIntent(text),null);
});
