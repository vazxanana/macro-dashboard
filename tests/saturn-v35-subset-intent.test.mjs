import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {subsetIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const fit='fit as many charts as possible';
test('Subset requests can require one specific canonical chart',()=>{
 assert.deepEqual(subsetIntent(fit),{action:'fit',required:null});
 assert.deepEqual(subsetIntent(fit+' keeping silver 30m'),{action:'fit',required:{market:'xag',frame:'30m'}});
 assert.deepEqual(subsetIntent('  Fit as many charts as possible keeping Gold at one hour!'),{action:'fit',required:{market:'xau',frame:'1h'}});
 for(const invalid of ['silver','30m','this chart','gold 2h','gold 1h and silver 30m','silver 30m then apply'])
  assert.equal(subsetIntent(fit+' keeping '+invalid),null);
});
test('Subset options are one-based in speech and limited to six',()=>{
 for(let i=1;i<=6;i++)assert.deepEqual(subsetIntent('preview option '+i),{action:'choose',index:i-1});
 for(const invalid of ['0','7','11','2.0','2 then apply','02'])assert.equal(subsetIntent('preview option '+invalid),null);
});
test('Deferred review and resumption require explicit bounded addition limits',()=>{
 assert.deepEqual(subsetIntent('Review deferred charts.'),{action:'deferred'});
 for(let limit=0;limit<=8;limit++)assert.deepEqual(subsetIntent('resume deferred charts with up to '+limit+(limit===1?' addition':' additions')),{action:'resume',limit});
 for(const invalid of ['9','-1','3.5','12','03'])assert.equal(subsetIntent('resume deferred charts with up to '+invalid+' additions'),null);
});
test('Subset parser rejects unrelated text, incomplete instructions and chained commands',()=>{
 for(const invalid of [null,{},'',fit+' now','please '+fit,'review deferred charts and apply','resume deferred charts','resume deferred charts with up to 3 additions then apply'])
  assert.equal(subsetIntent(invalid),null);
});
