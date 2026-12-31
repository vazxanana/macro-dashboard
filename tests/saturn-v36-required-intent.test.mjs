import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {requiredDurationIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const request=(label,limit)=>'Match due charts including '+label+' with up to '+limit+(limit===1?' addition.':' additions!');
test('Required moving averages accept all four families and normalize labels in both modes',()=>{
 for(const t of ['ema','sma','wma','hma'])for(const n of [2,12,500]){
  const input=t+' '+n,label=input.toUpperCase();
  assert.deepEqual(requiredDurationIntent('Why is '+input+' missing?'),{mode:'whyMissing',label});
  for(let limit=1;limit<=8;limit++)assert.deepEqual(requiredDurationIntent(request(input,limit)),{mode:'required',label,limit});
 }
});
test('Required duration requests reject unsupported labels, periods and budgets',()=>{
 for(const label of ['EMA 0','SMA 1','WMA 501','HMA 012','EMA 12.5','ATR 10','RSI 14','EMA']){
  assert.equal(requiredDurationIntent(request(label,3)),null);
  assert.equal(requiredDurationIntent('why is '+label+' missing'),null);
 }
 for(const limit of [0,9,10,-1,'02','1.5'])assert.equal(requiredDurationIntent(request('EMA 12',limit)),null);
});
test('Required duration commands reject incomplete, negated and chained requests',()=>{
 for(const text of [null,{},42,'','why is EMA 12 missing then add it','match due charts including EMA 12',
  'do not match due charts including EMA 12 with up to 3 additions',request('SMA 12',2)+' Apply now'])
  assert.equal(requiredDurationIntent(text),null);
});
