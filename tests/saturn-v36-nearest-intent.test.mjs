import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {nearestDurationIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const find='Find closest duration for ',preview='Preview closest duration within ';
test('Nearest duration requests normalize supported moving average labels',()=>{
 for(const t of ['ema','sma','wma','hma'])for(const n of [2,10,500])
  assert.deepEqual(nearestDurationIntent(find+t+' '+n+'?'),{mode:'nearest',label:t.toUpperCase()+' '+n});
 for(const bad of ['EMA 1','SMA 501','ATR 10','EMA 010','HMA 2.5'])assert.equal(nearestDurationIntent(find+bad),null);
});
test('Nearest previews accept zero to twenty-five percent with hundredths precision',()=>{
 for(const value of ['0','0.01','2.5','20','24.99','25.00'])for(const unit of [' percent','%',' %'])
  assert.deepEqual(nearestDurationIntent(preview+value+unit+'.'),{mode:'nearestPreview',tolerance:Number(value)});
 for(const bad of ['-1','25.01','26','0.001','02','2.'])assert.equal(nearestDurationIntent(preview+bad+'%'),null);
});
test('Nearest requests reject missing units, unrelated labels and extra actions',()=>{
 for(const text of [null,{},42,'',preview+'20',preview+'20% then apply',find+'EMA 10 and SMA 20','do not '+find+'EMA 10'])
  assert.equal(nearestDurationIntent(text),null);
});
