import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeCoverage}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const row={market:'xau',frame:'1h',missing:['EMA 20'],extra:['SMA 30']};
const report={total:3,shared:['EMA 10'],rows:[row,{market:'xag',frame:'30m',missing:['EMA 20','HMA 2'],extra:['WMA 500']}]};
test('Coverage report names numbered moving-average gaps and identifies the largest',()=>{
 const reply=describeCoverage(report);
 assert.match(reply,/moving averages only.*source periods, 3.*shared, EMA 10.*option 1, gold 1h.*missing, EMA 20.*extra, SMA 30.*option 2, silver 30m.*HMA 2.*WMA 500/i);
 assert.match(reply,/starting chart restored.*biggest gap.*option 2/i);
});
test('Coverage report handles ties and charts without missing studies',()=>{
 assert.match(describeCoverage({...report,rows:[row,{...row,frame:'4h'}]}),/biggest gap.*option 1 or 2/i);
 assert.doesNotMatch(describeCoverage({...report,rows:[{...row,missing:[]}]}),/biggest gap/i);
});
test('Coverage report rejects invalid labels, markets and intervals without claiming restoration',()=>{
 for(const change of [{market:'private'},{frame:'private'},{missing:['RSI 14']},{extra:['EMA 501']},{missing:['HMA 1']},{extra:['SMA 12 private']}]){
  assert.doesNotMatch(describeCoverage({...report,rows:[{...row,...change}]}),/private|restored|option/i);
 }
 assert.doesNotMatch(describeCoverage({...report,shared:['private']}),/private|restored/i);
});
