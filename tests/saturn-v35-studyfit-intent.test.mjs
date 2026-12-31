import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {studyFitIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const fit='fit as many studies as possible';
test('Study fit identifies the request without requiring a particular period',()=>{
 assert.deepEqual(studyFitIntent('  Fit as many studies as possible! '),{action:'studies',required:null});
});
test('Study fit accepts a single required moving average from 2 through 500',()=>{
 for(const t of ['ema','sma','wma','hma'])for(const n of [2,20,500])
  assert.deepEqual(studyFitIntent(fit+' keeping '+t.toUpperCase()+' '+n),{action:'studies',required:{t,n}});
});
test('Study fit rejects unsupported periods, other goals and chained requests',()=>{
 for(const invalid of ['EMA 1','SMA 501','WMA 020','HMA -3','EMA 2.5','EMA','ATR 14','SMA 20 and WMA 40','EMA 20 then apply'])
  assert.equal(studyFitIntent(fit+' keeping '+invalid),null);
 for(const invalid of [null,{},fit+' keeping',fit+' and apply','do not '+fit,'fit as many charts as possible'])
  assert.equal(studyFitIntent(invalid),null);
});
