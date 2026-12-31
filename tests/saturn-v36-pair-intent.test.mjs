import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {pairedDurationIntent}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const request=(a,b,n)=>'Align '+a+' and '+b+' across due charts with up to '+n+(n===1?' addition.':' additions!');
test('Paired duration requests preserve two distinct labels in spoken order',()=>{
 for(const labels of [['EMA 10','EMA 12'],['SMA 2','WMA 2'],['HMA 500','EMA 2']])for(let limit=1;limit<=8;limit++)
  assert.deepEqual(pairedDurationIntent(request(labels[0].toLowerCase(),labels[1],limit)),{mode:'pair',labels,limit});
});
test('Paired duration requests reject duplicate labels and invalid periods on either side',()=>{
 for(const bad of ['ema 10','EMA 1','SMA 501','ATR 10','HMA 020','WMA 2.5']){
  assert.equal(pairedDurationIntent(request(bad,'EMA 10',3)),null);
  assert.equal(pairedDurationIntent(request('EMA 10',bad,3)),null);
 }
});
test('Paired durations reject invalid budgets and chained actions',()=>{
 for(const invalid of [0,9,-1,2.5,'02'])assert.equal(pairedDurationIntent(request('EMA 10','EMA 12',invalid)),null);
 const q=request('EMA 10','EMA 12',3);
 for(const text of [null,{},42,'','align EMA 10 and EMA 12','do not '+q,q+' Apply now'])assert.equal(pairedDurationIntent(text),null);
});
